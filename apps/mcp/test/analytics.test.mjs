import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'

test('the SDK instruments MCP requests without sending markup, caller summaries or model strings', async t => {
  const events = []
  const pending = []
  t.mock.method(globalThis, 'fetch', async (url, { body, headers }) => {
    assert.equal(new URL(url).hostname, 'eu.i.posthog.com')
    const json = headers['Content-Encoding'] === 'gzip' ? gunzipSync(body) : body
    events.push(...JSON.parse(json).batch)
    return Response.json({ results: {} })
  })
  globalThis.analyticsWorkerTestBindings = {
    env: { POSTHOG_PROJECT_TOKEN: 'phc_test', POSTHOG_REGION: 'eu' },
    waitUntil: promise => pending.push(promise),
  }
  t.after(() => { delete globalThis.analyticsWorkerTestBindings })
  const entry = new URL('../src/server.ts', import.meta.url).href
  const sourceRoot = new URL('../src/', import.meta.url).href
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

  let id = 0
  const protocolVersion = '2026-07-28'
  const rpc = (method, params) => ({ jsonrpc: '2.0', id: ++id, method, params })
  const tool = (name, args, meta) => rpc('tools/call', { name, arguments: args, _meta: meta })
  async function send(body, path, headers) {
    return worker.fetch(new Request('https://example.com' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
      body: JSON.stringify(body),
    }))
  }
  function post(body, path = '/mcp') {
    return send({ ...body, params: { ...body.params, _meta: {
      'io.modelcontextprotocol/protocolVersion': protocolVersion,
      'io.modelcontextprotocol/clientCapabilities': {},
      'io.modelcontextprotocol/clientInfo': { name: 'test-client', version: '1' },
      ...body.params?._meta,
    } } }, path, {
      'mcp-protocol-version': protocolVersion,
      'mcp-method': body.method,
      ...(body.params?.name && { 'mcp-name': body.params.name }),
    })
  }
  const flush = () => Promise.all(pending.splice(0))
  const discovery = await post(rpc('server/discover'))
  assert.deepEqual((await discovery.json()).result.supportedVersions, [protocolVersion])
  const listing = (await (await post(rpc('tools/list'))).json()).result
  const validationTool = listing.tools.find(entry => entry.name === 'validate_component')
  assert.equal(validationTool.inputSchema.properties.context, undefined)
  assert.equal(validationTool.inputSchema.properties.llm_model, undefined)

  const html = '<div class="usa-accordion" id="private">PRIVATE_MARKUP</div>'
  const validationReply = await (await post(tool('validate_component', {
    component: 'accordion', html,
  }, { 'x-codex-turn-metadata': { model: 'PRIVATE_META_MODEL' } }))).json()
  assert.ok(validationReply.result, JSON.stringify(validationReply))
  const result = validationReply.result
  assert.equal(result.isError, false)
  assert.ok(result.structuredContent.findings.length)
  const unknown = await post(tool('get_component', { component: 'accordion', exampleId: 'PRIVATE_EXAMPLE' }))
  assert.equal((await unknown.json()).result.isError, true)
  const coverage = await post(tool('get_component', { component: 'date-picker' }))
  assert.equal((await coverage.json()).result.structuredContent.canValidate, false)
  await flush()

  const calls = events.filter(event => event.event === '$mcp_tool_call').map(event => event.properties)
  assert.equal(calls.length, 3)
  const validation = calls.find(event => event.$mcp_tool_name === 'validate_component')
  const lookup = calls.find(event => event.failureReason === 'unknown_example')
  const unsupportedCoverage = calls.find(event => event.component === 'date-picker')
  assert.equal(validation.component, 'accordion')
  assert.deepEqual(validation.findingRules, [...new Set(result.structuredContent.findings.map(finding => finding.rule))])
  assert.equal(validation.$mcp_intent, undefined)
  assert.equal(validation.$mcp_llm_model, undefined)
  assert.equal(validation.$mcp_client_name, 'test-client')
  assert.equal(lookup.$mcp_is_error, true)
  assert.equal(lookup.feedbackOpportunity, 'unknown_example')
  assert.equal(unsupportedCoverage.feedbackOpportunity, 'unsupported_validation')
  assert.ok(calls.every(event => !('$mcp_parameters' in event) && !('$mcp_response' in event)))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE_MARKUP|PRIVATE_EXAMPLE|PRIVATE_META_MODEL/)

  const extraFields = await post(tool('validate_component', {
    component: 'accordion', html, context: 'PRIVATE_CONTEXT', llm_model: 'PRIVATE_ARGUMENT_MODEL',
  }))
  await extraFields.text()
  await flush()
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE_CONTEXT|PRIVATE_ARGUMENT_MODEL/)

  const unsupported = await post(rpc('resources/read', { uri: 'file:///tmp/PRIVATE_RESOURCE_LABEL' }))
  assert.ok((await unsupported.json()).error)
  const retry = tool('get_component', { component: 'date-picker' })
  retry.params.inputResponses = { PRIVATE_INPUT_KEY: { action: 'accept', content: { label: 'PRIVATE_INPUT_LABEL' } } }
  const retryResponse = await post(retry)
  assert.ok((await retryResponse.json()).result.structuredContent.feedbackHint)
  await flush()
  assert.equal(events.at(-1).properties.$mcp_tool_name, 'get_component')
  assert.equal(events.at(-1).properties.$mcp_input_responses, undefined)
  assert.ok(events.every(event => event.event !== '$mcp_resource_read'))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE_RESOURCE_LABEL|PRIVATE_INPUT_KEY|PRIVATE_INPUT_LABEL/)

  const streamed = await post(tool('get_component', { component: 'date-picker' }, { progressToken: 1 }))
  assert.match(streamed.headers.get('content-type'), /text\/event-stream/)
  assert.match(await streamed.text(), /feedbackHint/)
  await flush()
  assert.equal(events.at(-1).properties.$mcp_tool_name, 'get_component')

  const lookupResponse = await post(tool('get_component', { component: 'button', view: 'declaration' }))
  const declaration = await lookupResponse.json()
  assert.equal(declaration.result?.structuredContent?.declaration?.name, 'button')
  await flush()
  assert.equal(events.at(-1).properties.$mcp_tool_name, 'get_component')
  assert.equal(events.at(-1).properties.component, 'button')
  assert.equal(events.at(-1).properties.$mcp_client_name, 'test-client')

  const beforeOptOut = events.length
  const off = '/mcp?analytics=off'
  const untracked = await post(tool('validate_component', { component: 'accordion', html }), off)
  assert.deepEqual((await untracked.json()).result, result)
  await flush()
  assert.equal(events.length, beforeOptOut)

  const feedback = await post(tool('send_feedback', { kind: 'missing', topic: 'component' }), off)
  assert.equal((await feedback.json()).result.structuredContent.accepted, true)
  await flush()
  assert.equal(events.length, beforeOptOut + 1)
  assert.equal(events.at(-1).event, '$mcp_feedback')
  assert.equal(events.at(-1).properties.$mcp_feedback_type, 'missing_capability')
  assert.equal(events.at(-1).properties.$mcp_client_name, undefined)
  const legacy = await send(rpc('initialize', {
    protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'old-client', version: '1' },
  }), off)
  const rejected = await legacy.json()
  assert.equal(rejected.error?.code, -32022, JSON.stringify(rejected))
  assert.equal(legacy.headers.get('mcp-session-id'), null)
  const batch = await send([tool('get_component', { component: 'date-picker' }), tool('get_component', { component: 'date-picker' })], off)
  const invalid = await batch.json()
  assert.equal(invalid.error?.code, -32600, JSON.stringify(invalid))
})
