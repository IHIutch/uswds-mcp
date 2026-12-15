import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { decodeSessionId, withMcpSessionHeader } from '@posthog/mcp'
import { H3 } from 'h3'
import { defineMcpHandler, defineTool } from 'h3-mcp'
import { z } from 'zod'
import { capture, withLegacyCallCheck } from '../src/analytics.ts'

function requestWithModel(model, mcp = {}, headers = {}) {
  return {
    req: new Request('https://uswds-mcp.example/mcp', { headers }),
    context: {
      mcp: { era: 'modern', meta: { 'x-codex-turn-metadata': { model } }, ...mcp },
    },
  }
}

test('PostHog receives native MCP events without private inputs or persistent identity', async t => {
  const events = []
  const hosts = []
  t.mock.method(globalThis, 'fetch', async (url, { body, headers }) => {
    hosts.push(new URL(url).hostname)
    const json = headers['Content-Encoding'] === 'gzip' ? gunzipSync(body) : body
    events.push(...JSON.parse(json).batch)
    return Response.json({ results: {} })
  })
  const config = { POSTHOG_PROJECT_TOKEN: 'phc_test', POSTHOG_REGION: 'eu' }
  const call = { toolName: 'validate_component', component: 'accordion', isError: false,
    html: 'PRIVATE', response: 'PRIVATE', sessionId: 'PRIVATE', error: 'PRIVATE' }
  await capture({}, call)
  assert.equal(hosts.length, 0)
  await capture(config, { ...call, scope: 'fragment',
    outcome: { valid: null, instances: 1, markupBytes: 42, findingRules: ['parts.trigger.required'], findingsTruncated: false } })
  await capture(config, { ...call, toolName: 'get_example', exampleId: 'invoice-accordion', isError: true,
    outcome: { failureReason: 'unknown_example' } })
  await capture(config, { ...call, component: 'PRIVATE@example.com', isError: true,
    outcome: { failureReason: 'unknown_component' } })
  await capture(config, { kind: 'missing', topic: 'component', impact: 'blocked',
    component: 'date-picker', toolName: 'unspecified', summary: 'PRIVATE' })
  assert.deepEqual(hosts, Array(4).fill('eu.i.posthog.com'))
  assert.deepEqual(events.map(e => e.event), ['$mcp_tool_call', '$mcp_tool_call', '$mcp_tool_call', '$mcp_feedback'])
  assert.ok(events.every(e => !('$mcp_duration_ms' in e.properties)))
  assert.equal(events[0].properties.component, 'accordion')
  assert.deepEqual(events[0].properties.$mcp_parameters, { component: 'accordion', scope: 'fragment', markupBytes: 42 })
  assert.deepEqual(events[0].properties.$mcp_response,
    { valid: null, instances: 1, findingRules: ['parts.trigger.required'], findingsTruncated: false })
  assert.equal(events[1].properties.$mcp_is_error, true)
  assert.equal(events[1].properties.$mcp_error_type, 'unknown_example')
  assert.deepEqual(events[1].properties.$mcp_parameters, { component: 'accordion', exampleId: 'invoice-accordion' })
  assert.deepEqual(events[1].properties.$mcp_response, { failureReason: 'unknown_example' })
  assert.deepEqual(events[2].properties.$mcp_parameters, { component: '[redacted]' })
  assert.equal(events[3].properties.$mcp_feedback_type, 'missing_capability')
  assert.equal(events[3].properties.$mcp_feedback_component, 'date-picker')
  assert.equal(new Set(events.map(e => e.distinct_id)).size, 4)
  assert.ok(events.every(e => e.options.process_person_profile === false && e.properties.$geoip_disable))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE/)
})

test('analytics labels builds and prefers client model without sending raw context or requests', async t => {
  const events = []
  t.mock.method(globalThis, 'fetch', async (_, { body, headers }) => {
    const json = headers['Content-Encoding'] === 'gzip' ? gunzipSync(body) : body
    events.push(...JSON.parse(json).batch.map(e => e.properties))
    return Response.json({ results: {} })
  })
  const config = { POSTHOG_PROJECT_TOKEN: 'phc_test', MCP_SERVER_BUILD: 'a'.repeat(40) }
  const tool = { toolName: 'get_component_api', component: 'accordion', isError: false }
  const request = requestWithModel('gpt-5.4', { clientInfo: { name: 'codex', version: '1.2.3' } },
    { 'user-agent': 'codex/1.2.3', authorization: 'Bearer PRIVATE' })
  await capture(config, tool, { context: ' Review PHP accordion accessibility ', request, llm_model: 'ignored' })
  await capture(config, tool, { context: 'Check styles using design tokens', llm_model: 'claude-sonnet-4-6' })
  await capture(config, { kind: 'missing', topic: 'component', impact: 'blocked', component: 'date-picker', toolName: 'unspecified' },
    { llm_model: 'gpt-5.4-mini', context: 'PRIVATE' })
  for (const context of ['<button>PRIVATE</button>', 'password is PRIVATE', 'access token PRIVATE', 'sk-lf-PRIVATE', 'PRIVATE@example.com',
    'https://PRIVATE', '<?php echo $PRIVATE ?>', 'PRIVATE 123-45-6789', 'PRIVATE'.repeat(30)]) {
    await capture(config, tool, { context, request: requestWithModel('sk-lf-PRIVATE'), llm_model: 'provider/sk-lf-PRIVATE' })
  }
  assert.ok(events.every(event => event.$mcp_server_build === config.MCP_SERVER_BUILD))
  assert.equal(events[0].$mcp_intent, 'Review PHP accordion accessibility')
  assert.equal(events[0].$mcp_intent_source, 'context_parameter')
  assert.equal(events[0].$mcp_llm_model, 'gpt-5.4')
  assert.equal(events[0].$mcp_llm_model_source, 'client_metadata')
  assert.equal(events[0].$mcp_client_name, 'codex')
  assert.equal(events[0].$mcp_client_version, '1.2.3')
  assert.equal(events[0].$mcp_client_user_agent, 'codex/1.2.3')
  assert.equal(events[1].$mcp_client_name, undefined)
  assert.equal(events[1].$mcp_intent, 'Check styles using design tokens')
  assert.equal(events[1].$mcp_llm_model, 'claude-sonnet-4-6')
  assert.equal(events[1].$mcp_llm_model_source, 'self_reported')
  assert.equal(events[2].$mcp_llm_model, 'gpt-5.4-mini')
  assert.ok(events.slice(3).every(e => !e.$mcp_intent && !e.$mcp_llm_model))
  assert.ok(events.filter(e => e.$mcp_parameters).every(e => Object.keys(e.$mcp_parameters).join() === 'component'))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE|ignored|\$mcp_response/)
})

test('legacy tool calls recover handshake identity and batch entries use their own model argument', async t => {
  const events = []
  t.mock.method(globalThis, 'fetch', async (_, { body, headers }) => {
    const json = headers['Content-Encoding'] === 'gzip' ? gunzipSync(body) : body
    events.push(...JSON.parse(json).batch.map(e => e.properties))
    return Response.json({ results: {} })
  })
  const config = { POSTHOG_PROJECT_TOKEN: 'phc_test' }
  const pending = []
  const tool = defineTool({
    name: 'test_tool',
    inputSchema: z.object({ llm_model: z.string() }),
    handler: ({ llm_model }, request) => {
      pending.push(capture(config, { toolName: 'test_tool', isError: false }, { request, llm_model }))
      return { content: [] }
    },
  })
  const handler = defineMcpHandler({ name: 'analytics-test', version: '1', tools: [tool] })
  const app = new H3().all('/mcp', event => withLegacyCallCheck(event, handler))
  const fetchMcp = withMcpSessionHeader(app.fetch)
  const rpc = (id, method, params) => ({ jsonrpc: '2.0', id, method, params })
  const post = (body, headers) => fetchMcp(new Request('https://example.com/%6dcp', {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-anthropic-client': 'claude-code', ...headers },
  }))
  const handshake = await post(rpc(1, 'initialize', {
    protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'legacy-client', version: '2.0' },
  }))
  const sessionToken = handshake.headers.get('mcp-session-id')
  assert.equal(decodeSessionId(sessionToken)?.clientName, 'legacy-client')
  assert.ok((await handshake.json()).result)
  const headers = { 'mcp-session-id': sessionToken, 'mcp-protocol-version': '2025-03-26' }
  const call = (id, llm_model, _meta) => rpc(id, 'tools/call', { name: tool.name, arguments: { llm_model }, _meta })
  const meta = { 'x-codex-turn-metadata': { model: 'gpt-5.4' } }
  assert.ok((await (await post(call(2, 'ignored', meta), headers)).json()).result)
  const batch = await post([call(3, 'anthropic/claude-sonnet-4-6', meta), call(4, 'gpt-5.4-mini')], headers)
  assert.ok((await batch.json()).every(reply => reply.result))
  await Promise.all(pending)
  assert.ok(events.every(e => e.$mcp_client_name === 'legacy-client' && e.$mcp_client_version === '2.0'))
  assert.ok(events.every(e => e.$mcp_vendor_client === 'claude-code'))
  assert.deepEqual(Object.fromEntries(events.map(e => [e.$mcp_llm_model, e.$mcp_llm_model_source])), {
    'gpt-5.4': 'client_metadata',
    'anthropic/claude-sonnet-4-6': 'self_reported',
    'gpt-5.4-mini': 'self_reported',
  })
  assert.ok(events.every(e => e.$session_id === undefined))
  assert.ok(events.every(e => !JSON.stringify(e).includes(sessionToken)))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE|ignored/)
})

test('Worker sends lookup and validation diagnostics without exposing them in MCP replies', async t => {
  const events = []
  t.mock.method(globalThis, 'fetch', async (_, { body, headers }) => {
    const json = headers['Content-Encoding'] === 'gzip' ? gunzipSync(body) : body
    events.push(...JSON.parse(json).batch.map(e => e.properties))
    return Response.json({ results: {} })
  })
  const pending = []
  globalThis.analyticsWorkerTestBindings = {
    env: { POSTHOG_PROJECT_TOKEN: 'phc_test' },
    waitUntil: promise => pending.push(promise),
  }
  t.after(() => { delete globalThis.analyticsWorkerTestBindings })
  const entry = new URL('../src/server.ts', import.meta.url).href
  const sourceRoot = new URL('../src/', import.meta.url).href
  // Supply the bindings and import resolution normally provided by Vite and Workers.
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === 'cloudflare:workers') {
        return { url: 'data:text/javascript,export const {env,waitUntil}=globalThis.analyticsWorkerTestBindings', shortCircuit: true }
      }
      if (context.parentURL?.startsWith(sourceRoot) && specifier.startsWith('.') && specifier.endsWith('.js')) {
        specifier = specifier.replace(/\.js$/, '.ts')
      }
      return next(specifier, context)
    },
    load(url, context, next) {
      if (url !== entry) return next(url, context)
      const source = 'import.meta.env = { MODE: "production" }\n' + readFileSync(new URL(url), 'utf8')
      return { format: 'module-typescript', shortCircuit: true, source }
    },
  })
  const { default: worker } = await import(entry).finally(() => hooks.deregister())
  async function call(name, args) {
    const response = await worker.fetch(new Request('https://example.com/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    }))
    const { result } = await response.json()
    assert.equal(result.isError, true)
    assert.equal(result.outcome, undefined)
    assert.equal(result.structuredContent.markupBytes, undefined)
    assert.equal(result.structuredContent.failureReason, undefined)
    await Promise.all(pending.splice(0))
    return events.at(-1)
  }
  const lookup = await call('get_example', { component: 'accordion', exampleId: 'invoice-accordion' })
  assert.equal(lookup.$mcp_error_type, 'unknown_example')
  assert.deepEqual(lookup.$mcp_parameters, { component: 'accordion', exampleId: 'invoice-accordion' })
  const blank = await call('validate_component', { component: 'accordion', html: ' ' })
  assert.equal(blank.$mcp_error_type, 'blank_markup')
  assert.equal(blank.$mcp_parameters.markupBytes, 1)
  const oversized = await call('validate_component', { component: 'accordion', html: 'é'.repeat(32_769) })
  assert.equal(oversized.$mcp_error_type, 'markup_too_large')
  assert.equal(oversized.$mcp_parameters.markupBytes, 65_538)
  assert.doesNotMatch(JSON.stringify(events), /é/)
})
