import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { toNodeHandler } from 'h3/node'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { app } from '../dist/server.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { chromium } from 'playwright-core'

test('serve the same tools over Streamable HTTP', async t => {
  const server = createServer(toNodeHandler(app)).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const endpoint = new URL(`http://127.0.0.1:${server.address().port}/mcp`)
  const client = new Client({ name: 'http', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(endpoint))
  t.after(() => client.close())
  await checkTools(client)
})

test('discover and use USWDS examples over stdio', async t => {
  const client = new Client({ name: 'smoke', version: '1' })
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['dist/stdio.js'] }))
  t.after(() => client.close())
  const choices = await checkTools(client)

  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage({ offline: true })
  const dist = 'node_modules/@uswds/uswds/dist'
  for (const { id } of choices) {
    const result = await client.callTool({ name: 'get_example', arguments: { component: 'accordion', exampleId: id } })
    const { html, version, fixture, template, setup } = result.structuredContent
    assert.equal(version, '3.14.0')
    assert.match(fixture, /\.json$/)
    assert.match(template, /\.twig$/)
    assert.match(setup.join(' '), /uswds.min.js/)
    await page.goto('about:blank')
    await page.setContent(html)
    await page.addScriptTag({ path: dist + '/js/uswds-init.min.js' })
    await page.addStyleTag({ path: dist + '/css/uswds.min.css' })
    await page.addScriptTag({ path: dist + '/js/uswds.min.js' })
    const buttons = page.locator('.usa-accordion__button')
    assert.ok(await buttons.count() > 1)
    for (const button of await buttons.all()) {
      const panel = await button.getAttribute('aria-controls')
      assert.equal(await page.locator(`[id="${panel}"]`).count(), 1)
    }
    assert.equal(await page.locator('[data-allow-multiple]').count(), Number(id === 'multiselectable'))
    if (id === 'bordered') {
      assert.equal(await page.locator('.usa-accordion--bordered').count(), 1)
      const button = buttons.first()
      const panel = page.locator('#' + await button.getAttribute('aria-controls'))
      assert.equal(await button.getAttribute('aria-expanded'), 'true')
      assert.equal(await panel.isVisible(), true)
      for (const expanded of [false, true]) {
        await button.press('Enter')
        assert.equal(await button.getAttribute('aria-expanded'), String(expanded))
        assert.equal(await panel.isVisible(), expanded)
      }
    }
  }
})

async function checkTools(client) {
  const call = (name, args) => client.callTool({ name, arguments: args })
  const component = 'accordion'
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['get_example', 'list_components', 'list_examples'])
  const list = await call('list_components', {})
  assert.equal(list.structuredContent.components[0].id, component)
  const variants = await call('list_examples', { component })
  const choices = variants.structuredContent.examples
  assert.deepEqual(choices.map(item => item.id), ['default', 'bordered', 'multiselectable'])

  const bad = await call('get_example', { component, exampleId: 'invented' })
  assert.equal(bad.isError, true)
  assert.deepEqual(bad.structuredContent.examples, choices)
  assert.ok(!bad.structuredContent.html)
  const unsupported = await call('list_examples', { component: 'invented' })
  assert.equal(unsupported.isError, true)
  assert.match(unsupported.content[0].text, /accordion/)
  const example = await call('get_example', { component, exampleId: 'bordered' })
  assert.match(example.structuredContent.html, /usa-accordion--bordered/)
  return choices
}
