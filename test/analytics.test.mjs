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

function postHogEvents(t, hosts, select = event => event) {
  const events = []
  t.mock.method(globalThis, 'fetch', async (url, { body, headers }) => {
    hosts?.push(new URL(url).hostname)
    const json = headers['Content-Encoding'] === 'gzip' ? gunzipSync(body) : body
    events.push(...JSON.parse(json).batch.map(select))
    return Response.json({ results: {} })
  })
  return events
}

function postHogProperties(t) {
  return postHogEvents(t, undefined, event => ({ ...event.properties, session_id: event.session_id }))
}

function requestWithModel(model, mcp = {}, headers = {}) {
  return {
    req: new Request('https://uswds-mcp.example/mcp', { headers }),
    context: {
      mcp: { era: 'modern', meta: { 'x-codex-turn-metadata': { model } }, ...mcp },
    },
  }
}

test('PostHog receives tool arguments and results without unrelated request fields', async t => {
  const hosts = []
  const events = postHogEvents(t, hosts)
  const config = { POSTHOG_PROJECT_TOKEN: 'phc_test', POSTHOG_REGION: 'eu' }
  const call = { toolName: 'validate_component', component: 'accordion', isError: false,
    response: 'PRIVATE', sessionId: 'PRIVATE', error: 'PRIVATE' }
  await capture({}, call)
  assert.equal(hosts.length, 0)
  await capture(config, { ...call, scope: 'fragment',
    structuredContent: { valid: null, instances: 1 },
    outcome: { markupBytes: 42, findingRules: ['parts.trigger.required'], findingsTruncated: false } })
  await capture(config, { ...call, toolName: 'get_example', exampleId: 'invoice-accordion', isError: true,
    outcome: { failureReason: 'unknown_example' } })
  await capture(config, { ...call, component: 'Date Picker', isError: true,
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
  assert.deepEqual(events[2].properties.$mcp_parameters, { component: 'Date Picker' })
  assert.equal(events[2].properties.$mcp_intent, 'Validate USWDS component HTML')
  assert.equal(events[3].properties.$mcp_intent, 'missing / component / date-picker / blocked')
  assert.equal(events[3].properties.$mcp_feedback_type, 'missing_capability')
  assert.equal(events[3].properties.$mcp_feedback_component, 'date-picker')
  assert.equal(new Set(events.map(e => e.distinct_id)).size, 4)
  assert.ok(events.every(e => e.options.process_person_profile === false && e.properties.$geoip_disable))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE/)
})

test('PostHog resolves model and intent without project-specific format restrictions', async t => {
  const events = postHogProperties(t)
  const config = { POSTHOG_PROJECT_TOKEN: 'phc_test', MCP_SERVER_BUILD: 'a'.repeat(40) }
  const tool = { toolName: 'get_component_api', component: 'accordion', isError: false }
  const request = requestWithModel('gpt-5.4', { clientInfo: { name: 'codex', version: '1.2.3' } },
    { 'user-agent': 'codex/1.2.3', authorization: 'Bearer PRIVATE' })
  await capture(config, tool, { context: ' Review PHP accordion accessibility ', request, llm_model: 'ignored' })
  await capture(config, tool, { context: 'Check styles using design tokens', llm_model: 'claude-sonnet-4-6' })
  await capture(config, { kind: 'missing', topic: 'component', impact: 'blocked', component: 'date-picker', toolName: 'unspecified' },
    { llm_model: 'gpt-5.4-mini', context: 'PRIVATE' })
  const task = 'Compare component_2026: ' + 'styles and spacing / '.repeat(8) + 'design tokens?'
  await capture(config, tool, { context: task, llm_model: 'provider/model:latest' })
  await capture(config, tool, { context: 'Review input for PRIVATE@example.com', llm_model: 'unknown' })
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
  assert.equal(events[3].$mcp_intent, task)
  assert.equal(events[3].$mcp_llm_model, 'provider/model:latest')
  assert.equal(events[4].$mcp_intent, 'Review input for [redacted]')
  assert.equal(events[4].$mcp_llm_model, undefined)
  assert.ok(events.filter(e => e.$mcp_parameters).every(e => Object.keys(e.$mcp_parameters).join() === 'component'))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE|ignored|\$mcp_response/)
})

test('legacy tool calls recover handshake identity and batch entries use their own model argument', async t => {
  const events = postHogProperties(t)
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
  assert.ok(events.every(e => e.$mcp_session_source === 'transport'))
  assert.ok(events.every(e => e.session_id))
  assert.equal(new Set(events.map(e => e.session_id)).size, 1)
  assert.ok(!JSON.stringify(events).includes(decodeSessionId(sessionToken).sessionId))
  assert.ok(events.every(e => !JSON.stringify(e).includes(sessionToken)))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE|ignored/)
})

test('PostHog recognizes client sessions and keeps raw metadata out of events', async t => {
  const events = postHogEvents(t)
  const first = crypto.randomUUID()
  const second = crypto.randomUUID()
  for (const sessionId of [first, first, second, undefined, undefined]) {
    const request = requestWithModel(undefined, { clientInfo: { name: 'codex-mcp-client' }, meta: { sessionId, extra: 'PRIVATE' } })
    await capture({ POSTHOG_PROJECT_TOKEN: 'phc_test' }, {
      toolName: 'list_components', isError: false,
    }, { request })
  }
  assert.equal(events.length, 5)
  assert.equal(events[0].properties.$mcp_session_source, 'client_metadata')
  assert.equal(events[0].session_id, events[1].session_id)
  assert.equal(new Set(events.map(e => e.session_id)).size, 4)
  assert.ok(events.every(e => e.options.process_person_profile === false))
  const text = JSON.stringify(events)
  assert.ok(!text.includes(first) && !text.includes(second))
  assert.doesNotMatch(text, /PRIVATE/)
})

test('Worker sends lookup and validation diagnostics without exposing them in MCP replies', async t => {
  const events = postHogProperties(t)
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
  function post(method, params, query = '', headers = {}) {
    return worker.fetch(new Request('https://example.com/mcp' + query, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }))
  }
  const hello = { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'client', version: '1' } }
  const session = (await post('initialize', hello)).headers.get('mcp-session-id')
  assert.ok(session)
  const headers = { 'mcp-session-id': session, 'user-agent': 'client/1' }
  async function call(name, args, isError = true) {
    const response = await post('tools/call', { name, arguments: args }, '', headers)
    const { result } = await response.json()
    assert.equal(result.isError, isError)
    assert.equal(result.outcome, undefined)
    assert.equal(result.structuredContent.markupBytes, undefined)
    assert.equal(result.structuredContent.failureReason, undefined)
    await Promise.all(pending.splice(0))
    const event = events.at(-1)
    assert.equal(event.$mcp_is_error, isError)
    assert.equal(event.$mcp_response.version, result.structuredContent.version)
    return event
  }
  const lookup = await call('get_example', { component: 'accordion', exampleId: 'Invoice_2026/accordion' })
  assert.equal(lookup.$mcp_intent, 'Get USWDS accordion example HTML')
  assert.equal(lookup.$mcp_intent_source, 'inferred')
  assert.equal(lookup.feedbackOpportunity, 'unknown_example')
  assert.equal(lookup.$mcp_error_type, 'unknown_example')
  assert.deepEqual(lookup.$mcp_parameters, { component: 'accordion', exampleId: 'Invoice_2026/accordion' })
  const blank = await call('validate_component', { component: 'accordion', html: ' ', context: '  ' })
  assert.equal(blank.$mcp_intent, 'Validate USWDS accordion HTML')
  assert.equal(blank.$mcp_intent_source, 'inferred')
  assert.equal(blank.feedbackOpportunity, undefined)
  assert.equal(blank.$mcp_error_type, 'blank_markup')
  assert.equal(blank.$mcp_parameters.markupBytes, 1)
  const oversized = await call('validate_component', { component: 'accordion', html: 'é'.repeat(32_769) })
  assert.equal(oversized.$mcp_error_type, 'markup_too_large')
  assert.equal(oversized.$mcp_parameters.markupBytes, 65_538)
  assert.ok(oversized.$mcp_parameters.html.startsWith('é'))
  assert.equal(blank.$mcp_parameters.html, ' ')
  assert.equal(lookup.$mcp_response.failureReason, 'unknown_example')
  assert.equal(lookup.$mcp_response.error, 'Unknown example')
  assert.equal(lookup.$mcp_error_message, 'Unknown example')
  assert.ok(lookup.$mcp_response.examples.length)
  const html = '<div class="usa-accordion" id="invoice">Acme invoice</div>'
  const validation = await call('validate_component', {
    component: 'accordion', html,
    context: 'Review the accordion', llm_model: 'gpt-5.4',
  }, false)
  assert.deepEqual(validation.$mcp_parameters, { component: 'accordion', scope: 'fragment',
    html, markupBytes: Buffer.byteLength(html) })
  assert.equal(validation.$mcp_intent, 'Review the accordion')
  assert.equal(validation.$mcp_llm_model, 'gpt-5.4')
  assert.ok(validation.$mcp_response.findings.length)
  assert.equal(validation.session_id, lookup.session_id)
  const example = await call('get_example', { component: 'accordion', exampleId: 'bordered', context: '' }, false)
  assert.equal(example.$mcp_intent, lookup.$mcp_intent)
  assert.equal(example.$mcp_intent_source, 'inferred')
  assert.match(example.$mcp_response.html, /usa-accordion--bordered/)
  assert.equal(example.feedbackOpportunity, undefined)
  const coverage = await call('list_components', {}, false)
  assert.equal(coverage.feedbackOpportunity, 'coverage_list')
  assert.match(coverage.$mcp_response.feedbackHint, /send_feedback/)
  const unsupported = await call('list_examples', { component: 'date-picker' })
  assert.equal(unsupported.feedbackOpportunity, 'unknown_component')
  assert.equal(unsupported.component, 'date-picker')
  const partial = await call('styling_guide', { component: 'accordion' }, false)
  assert.match(partial.$mcp_response.feedbackHint, /send_feedback/)
  assert.equal(partial.feedbackOpportunity, 'unsupported_settings')
  const complete = await call('styling_guide', { component: 'modal' }, false)
  assert.equal(complete.$mcp_response.feedbackHint, undefined)
  assert.equal(complete.feedbackOpportunity, undefined)
  assert.equal(validation.$mcp_response.feedbackHint, undefined)
  assert.equal(validation.feedbackOpportunity, undefined)
  const serialized = JSON.stringify(events)
  assert.ok(!serialized.includes(session) && !serialized.includes(decodeSessionId(session).sessionId))
  const beforeOptOut = events.length
  const off = '?analytics=off'
  const handshake = await post('initialize', hello, off)
  assert.ok((await handshake.json()).result)
  assert.equal(handshake.headers.get('mcp-session-id'), null)
  const optedOut = await post('tools/call', { name: 'validate_component', arguments: {
    component: 'accordion', html,
  } }, off, headers)
  assert.deepEqual((await optedOut.json()).result.structuredContent.findings, validation.$mcp_response.findings)
  await Promise.all(pending.splice(0))
  assert.equal(events.length, beforeOptOut)
  const feedback = await post('tools/call', { name: 'send_feedback', arguments: {
    kind: 'missing', topic: 'component', llm_model: 'gpt-5.4',
  } }, off, headers)
  assert.equal((await feedback.json()).result.structuredContent.accepted, true)
  await Promise.all(pending.splice(0))
  assert.equal(events.length, beforeOptOut + 1)
  assert.equal(events.at(-1).feedbackOpportunity, undefined)
  assert.equal(events.at(-1).$mcp_feedback_type, 'missing_capability')
  assert.equal(events.at(-1).$mcp_client_name, undefined)
  assert.equal(events.at(-1).$mcp_client_user_agent, undefined)
  assert.equal(events.at(-1).$mcp_llm_model, undefined)
})
