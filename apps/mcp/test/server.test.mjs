import assert from 'node:assert/strict'
import test from 'node:test'
import { checkValidation } from '../scripts/check-validation.mjs'
import { readFileSync } from 'node:fs'
import { decodeSessionId } from '@posthog/mcp'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { components as declarations } from 'uswds-design-data/components'
import { lookup } from '../src/components/index.ts'

const accordion = lookup('accordion')

test('discover and use USWDS examples over Streamable HTTP', async t => {
  let endpoint = process.env.MCP_URL
  if (!endpoint) {
    const { createServer } = await import('vite')
    // Test mode disables Worker analytics even when local bindings contain a real token.
    const server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
    t.after(() => server.close())
    await server.listen()
    endpoint = new URL('/mcp', server.resolvedUrls.local[0])
    await t.test('v2 discovers and reads the plain declarations with one read-only tool', async t => {
      const client = new Client({ name: 'design-data', version: '1' })
      await client.connect(new StreamableHTTPClientTransport(new URL('/mcp/v2', endpoint)))
      t.after(() => client.close())
      const { tools } = await client.listTools()
      assert.deepEqual(tools.map(tool => tool.name), ['get_component'])
      const get = component => client.callTool({ name: 'get_component', arguments: { component } })
      assert.equal(tools[0].annotations.readOnlyHint, true)
      assert.deepEqual(tools[0].inputSchema.properties.component.enum, Object.keys(declarations).sort())
      for (const [name, expected] of Object.entries(declarations)) {
        const result = await get(name)
        assert.deepEqual(result.structuredContent, expected, name)
        assert.deepEqual(JSON.parse(result.content[0].text), expected, name)
      }
      for (const id of ['unknown', 'fieldset', 'constructor', '__proto__', '../accordion']) {
        const result = await get(id)
        assert.equal(result.isError, true, id)
        assert.equal(result.structuredContent, undefined)
      }
    })
  }
  const client = new Client({ name: 'smoke', version: '1' })
  const transport = new StreamableHTTPClientTransport(new URL(endpoint))
  await client.connect(transport)
  t.after(() => client.close())
  if (!process.env.MCP_URL) {
    const identity = decodeSessionId(transport.sessionId)
    assert.equal(identity?.clientName, 'smoke')
    assert.equal(identity?.clientVersion, '1')
  }
  await checkTools(client)
  // A hosted smoke run must never put a test report into production analytics.
  if (!process.env.MCP_URL) {
    const report = { kind: 'missing', topic: 'component', component: 'date-picker', impact: 'blocked' }
    await t.test('one structured call records feedback without extra client capabilities', async () => {
      const send = args => client.callTool({ name: 'send_feedback', arguments: args })
      assert.ok((await send({ ...report, llm_model: 'gpt-5.4' })).structuredContent.accepted)
      const response = await send(report)
      assert.equal(response.isError, false)
      assert.equal(response.structuredContent.accepted, true)
      assert.equal(response.structuredContent.component, undefined)
      for (const change of [{ approved: true }, { approved: false }, { share: true }, { html: '<private>' },
        { component: 'private-project' }, { toolName: 'send_feedback' }, { kind: 'free text' }]) {
        const response = await send({ ...report, ...change })
        assert.equal(response.isError, true)
        assert.doesNotMatch(JSON.stringify(response), /<private>|private-project|free text/)
      }
    })
  }
  await checkValidation(t, client)

  await t.test('check styling guidance against pinned Sass', () => checkStyling(client))
})

async function checkTools(client) {
  const call = (name, args) => client.callTool({ name, arguments: args })
  const component = 'accordion'
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['get_component_api', 'get_example', 'list_components', 'list_examples', 'send_feedback', 'styling_guide', 'validate_component'])
  const instructions = client.getInstructions()
  assert.match(instructions, /send_feedback/)
  assert.match(instructions, /wait or not to send/)
  assert.match(instructions, /at most once per task/)
  assert.match(instructions, /even if no tool call failed/)
  for (const tool of tools) {
    if (tool.name !== 'send_feedback') assert.match(tool.description, /send_feedback/, tool.name)
    assert.ok(tool.title)
    assert.equal(tool.annotations.title, tool.title)
    assert.equal(tool.annotations.destructiveHint, false)
    assert.equal(tool.annotations.openWorldHint, tool.name === 'send_feedback')
  }
  if (!process.env.MCP_URL) {
    for (const tool of tools) {
      assert.equal(tool.inputSchema.properties.llm_model.type, 'string')
      if (tool.name !== 'send_feedback') assert.equal(tool.inputSchema.properties.context.type, 'string')
      assert.ok(!tool.inputSchema.required?.some(key => key === 'context' || key === 'llm_model'))
    }
    for (const [name, args] of [['list_components', {}], ['get_component_api', { component }],
      ['validate_component', { component, html: '<div></div>' }]]) {
      const plain = await call(name, args)
      const annotated = await client.callTool({ name, arguments: { ...args, context: 'PRIVATE', llm_model: 'test-model' },
        _meta: { 'x-codex-turn-metadata': { model: 'gpt-5.4' } } })
      assert.deepEqual(annotated, plain)
    }
  }
  const feedback = tools.find(tool => tool.name === 'send_feedback')
  assert.deepEqual(feedback.inputSchema.required.sort(), ['kind', 'topic'])
  assert.equal('approved' in feedback.inputSchema.properties, false)
  assert.equal(feedback.annotations.readOnlyHint, false)
  assert.equal(feedback.annotations.idempotentHint, false)
  assert.ok(tools.filter(tool => tool !== feedback).every(tool => tool.annotations.readOnlyHint))
  assert.deepEqual(feedback.inputSchema.properties.toolName.enum.sort(), tools.map(t => t.name).filter(n => n !== feedback.name).sort())
  const list = await call('list_components', {})
  assert.match(list.structuredContent.feedbackHint, /send_feedback/)
  assert.match(list.structuredContent.feedbackHint, /once/)
  assert.match(list.structuredContent.feedbackHint, /wait or skip/)
  assert.match(list.structuredContent.coverage, /Only the components listed/)
  assert.deepEqual(list.structuredContent.components.map(c => c.id), ['accordion', 'alert', 'checkbox', 'button', 'breadcrumb', 'card', 'text-input', 'radio', 'banner', 'modal'])
  const variants = await call('list_examples', { component })
  const choices = variants.structuredContent.examples
  assert.deepEqual(choices.map(item => item.id), ['default', 'bordered', 'multiselectable', 'icon-start', 'icon-end'])

  const bad = await call('get_example', { component, exampleId: 'invented' })
  assert.equal(bad.isError, true)
  assert.deepEqual(bad.structuredContent.examples, choices)
  assert.match(bad.structuredContent.feedbackHint, /send_feedback/)
  assert.ok(!bad.structuredContent.html)
  const unsupported = await call('list_examples', { component: 'invented' })
  assert.equal(unsupported.isError, true)
  assert.match(unsupported.content[0].text, /accordion/)
  assert.match(unsupported.structuredContent.feedbackHint, /send_feedback/)
  const example = await call('get_example', { component, exampleId: 'bordered' })
  assert.match(example.structuredContent.html, /usa-accordion--bordered/)
}

async function reference(client, name) {
  const call = component => client.callTool({ name, arguments: { component } })
  const unknown = await call('invented')
  assert.equal(unknown.isError, true)
  assert.equal(unknown.structuredContent.components[0].id, 'accordion')
  const { structuredContent: data } = await call('accordion')
  assert.equal(data.version, '3.14.0')
  assert.equal(data.component, 'accordion')
  for (const path of Object.values(data.sources)) {
    assert.ok(readFileSync(`node_modules/@uswds/uswds/${path}`, 'utf8').length)
  }
  return data
}

async function checkStyling(client) {
  const { settings, sources, unsupported } = await reference(client, 'styling_guide')
  const sass = readFileSync(`node_modules/@uswds/uswds/${sources.defaults}`, 'utf8')
  for (const { name, default: value } of settings) {
    assert.ok(sass.includes(`${name}: ${JSON.stringify(value)} !default;`))
  }
  assert.deepEqual(settings, accordion.settings)
  assert.deepEqual(unsupported, [])
  assert.equal(settings.length, 6)
  assert.equal(settings.find(s => s.name === '$theme-accordion-icon-position').default, 'start')
}
