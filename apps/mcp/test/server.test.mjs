import assert from 'node:assert/strict'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

test('discover tools, fetch an example and validate markup over Streamable HTTP', async t => {
  let endpoint = process.env.MCP_URL
  if (!endpoint) {
    const { createServer } = await import('vite')
    // Test mode disables Worker analytics even when local bindings contain a real token.
    const server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
    t.after(() => server.close())
    await server.listen()
    endpoint = new URL('/mcp', server.resolvedUrls.local[0])
  }

  const client = new Client({ name: 'smoke', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)))
  t.after(() => client.close())

  const { tools } = await client.listTools()
  for (const name of ['get_example', 'validate_component', 'send_feedback']) {
    assert.ok(tools.some(tool => tool.name === name), name)
  }

  const component = 'accordion'
  const example = await client.callTool({ name: 'get_example', arguments: { component, exampleId: 'bordered' } })
  assert.ok(!example.isError)
  const { html } = example.structuredContent
  assert.match(html, /usa-accordion--bordered/)

  const validate = html => client.callTool({
    name: 'validate_component', arguments: { component, html, scope: 'document' },
  })
  const valid = await validate(html)
  assert.ok(!valid.isError)
  assert.equal(valid.structuredContent.valid, true)

  const privateId = 'private-panel-id'
  const invalid = await validate(html.replace(/aria-controls="[^"]+"/, `aria-controls="${privateId}"`))
  assert.ok(!invalid.isError)
  assert.equal(invalid.structuredContent.valid, false)
  assert.ok(invalid.structuredContent.findings.some(finding => finding.rule.endsWith('aria-controls.references')))
  assert.ok(!JSON.stringify(invalid).includes(privateId))
})
