import assert from 'node:assert/strict'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { capture, clientModel } from '../src/analytics.ts'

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
  await capture(config, call)
  await capture(config, { ...call, component: 'PRIVATE', isError: true })
  await capture(config, { kind: 'missing', topic: 'component', impact: 'blocked',
    component: 'date-picker', toolName: 'unspecified', summary: 'PRIVATE' })
  assert.deepEqual(hosts, Array(3).fill('eu.i.posthog.com'))
  assert.deepEqual(events.map(e => e.event), ['$mcp_tool_call', '$mcp_tool_call', '$mcp_feedback'])
  assert.ok(events.every(e => !('$mcp_duration_ms' in e.properties)))
  assert.equal(events[0].properties.component, 'accordion')
  assert.equal(events[1].properties.$mcp_is_error, true)
  assert.equal(events[2].properties.$mcp_feedback_type, 'missing_capability')
  assert.equal(events[2].properties.$mcp_feedback_component, 'date-picker')
  assert.equal(new Set(events.map(e => e.distinct_id)).size, 3)
  assert.ok(events.every(e => e.options.process_person_profile === false && e.properties.$geoip_disable))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE|\$mcp_parameters|\$mcp_response/)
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
  await capture(config, tool, { context: ' Review PHP accordion accessibility ', clientModel: 'gpt-5.4', llm_model: 'ignored' })
  await capture(config, tool, { context: 'Check styles using design tokens', llm_model: 'claude-sonnet-4-6' })
  await capture(config, { kind: 'missing', topic: 'component', impact: 'blocked', component: 'date-picker', toolName: 'unspecified' },
    { llm_model: 'gpt-5.4-mini', context: 'PRIVATE' })
  for (const context of ['<button>PRIVATE</button>', 'password is PRIVATE', 'access token PRIVATE', 'sk-lf-PRIVATE', 'PRIVATE@example.com',
    'https://PRIVATE', '<?php echo $PRIVATE ?>', 'PRIVATE 123-45-6789', 'PRIVATE'.repeat(30)]) {
    await capture(config, tool, { context, clientModel: 'sk-lf-PRIVATE', llm_model: 'PRIVATE@example.com' })
  }
  assert.ok(events.every(event => event.$mcp_server_build === config.MCP_SERVER_BUILD))
  assert.equal(events[0].$mcp_intent, 'Review PHP accordion accessibility')
  assert.equal(events[0].$mcp_intent_source, 'context_parameter')
  assert.equal(events[0].$mcp_llm_model, 'gpt-5.4')
  assert.equal(events[0].$mcp_llm_model_source, 'client_metadata')
  assert.equal(events[1].$mcp_intent, 'Check styles using design tokens')
  assert.equal(events[1].$mcp_llm_model, 'claude-sonnet-4-6')
  assert.equal(events[1].$mcp_llm_model_source, 'self_reported')
  assert.equal(events[2].$mcp_llm_model, 'gpt-5.4-mini')
  assert.ok(events.slice(3).every(e => !e.$mcp_intent && !e.$mcp_llm_model))
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE|ignored|\$mcp_parameters|\$mcp_response/)
})

test('only per-message client metadata can override a self-reported model', () => {
  const meta = { 'x-codex-turn-metadata': { model: 'gpt-5.4' } }
  assert.equal(clientModel({ era: 'modern', meta }), 'gpt-5.4')
  assert.equal(clientModel({ era: 'legacy', meta }), undefined)
  assert.equal(clientModel({ era: 'modern', meta: {} }), undefined)
})
