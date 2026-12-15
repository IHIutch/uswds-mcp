import assert from 'node:assert/strict'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { capture } from '../src/analytics.ts'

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
