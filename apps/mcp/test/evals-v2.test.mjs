import { inspect } from 'node:util'
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fakeText } from '@tanstack/ai/testing'
import { connect, evaluate, score } from '../evals/runner.mjs'
import { checkV2Catalog } from '../evals/catalog-v2.mjs'
import { components } from 'uswds-design-data/components'
import { runV2 } from '../evals/v2.mjs'

test('v2 evaluation discovers only the real read-only lookup', async t => {
  const mcp = await connect(undefined, 'v2')
  t.after(mcp.close)
  assert.deepEqual(mcp.tools.map(tool => tool.name), ['get_component'])
  assert.match(mcp.endpoint, /^http:\/\/127\.0\.0\.1:\d+\/mcp\/v2$/)
  const [tool] = mcp.tools
  for (const tools of [[], [tool, { name: 'send_feedback' }], [{ ...tool, metadata: {} }]]) {
    assert.throws(() => checkV2Catalog(tools), /read-only get_component/)
  }
  const inputSchema = structuredClone(tool.inputSchema)
  inputSchema.properties.component.enum.pop()
  assert.throws(() => checkV2Catalog([{ ...tool, inputSchema }]), /catalog/)
  await assert.rejects(connect(new URL('/mcp', mcp.endpoint).href, 'v2'), /read-only get_component/)
  const remote = await connect(mcp.endpoint + '?token=secret', 'v2')
  t.after(remote.close)
  assert.equal(remote.endpoint, mcp.endpoint)
  inputSchema.properties.component.enum.push('unknown')
  const failed = await replay({ ...remote, tools: [{ ...tool, inputSchema }] }, 'unknown')
  assert.equal(failed.calls[0].outcome, 'rejected')
  assert.deepEqual(failed.failures, ['Expected retrieved for get_component, got rejected'])
})

function replay(mcp, component) {
  const fixture = {
    id: 'v2-test', prompt: 'Look up this component.',
    calls: [['get_component', { component }, 'retrieved']],
  }
  const adapter = fakeText()
  adapter.setResponses([{ toolCalls: [{ name: 'get_component', input: { component } }] }, { text: 'Done' }])
  return evaluate(fixture, adapter, mcp)
}

test('matching arguments cannot earn retrieval credit on an MCP error', async () => {
  const tool = {
    name: 'get_component', description: 'Lookup', inputSchema: { type: 'object' },
    metadata: { mcp: { annotations: { readOnlyHint: true } } },
  }
  const result = await replay({ tools: [tool], lookup: async () => ({ isError: true, content: [] }) }, 'time-picker')
  assert.equal(result.calls[0].outcome, 'error')
  assert.deepEqual(result.failures, ['Expected retrieved for get_component, got error'])
  const lookup = async () => ({ isError: true, content: [{ type: 'text', text: 'Internal server error' }] })
  const unknown = await replay({ tools: [tool], lookup }, 'radio-buttons')
  assert.equal(unknown.calls[0].outcome, 'error')
})

test('offline v2 report preserves declaration evidence and rejected attempts before recovery', async t => {
  const dir = mkdtempSync(`${tmpdir()}/uswds-v2-`)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { path } = await runV2(undefined, dir)
  const report = JSON.parse(readFileSync(path))
  assert.equal(report.version, 1)
  assert.equal(report.dataset, 'uswds-mcp-v2')
  assert.equal(report.preflight.length, 6)
  assert.ok(report.preflight.every(item => item.eligible && item.outcome === 'retrieved'))
  assert.deepEqual(report.preflight.find(item => item.component === 'data-visualizations').supported,
    ['guidance', 'narrative', 'data'])
  const [time, recovery] = report.results
  assert.deepEqual(time.failures, [])
  assert.deepEqual(recovery.failures, [])
  assert.deepEqual(time.calls[0].declaration, components['time-picker'])
  assert.equal(time.calls[0].declaration.options.step.default, 30)
  assert.deepEqual(recovery.calls.map(call => [call.input.component, call.outcome]), [
    ['radio-buttons', 'rejected'], ['radio', 'retrieved'],
  ])
  assert.deepEqual(recovery.calls[1].declaration, components.radio)
  assert.ok(recovery.calls[1].turn > recovery.calls[0].turn)
})

test('retrieval alone cannot pass a different tool or arguments', () => {
  const fixture = { calls: [['get_component', { component: 'radio' }, 'retrieved']] }
  for (const [name, input] of [['other', { component: 'radio' }], ['get_component', { component: 'table' }],
    ['get_component', { component: 'radio', extra: true }]]) {
    assert.ok(score(fixture, [{ name, input, outcome: 'retrieved' }], 'Done').length)
  }
})

test('failed v2 discovery reports only the origin and path', async () => {
  const url = 'http://user:password@127.0.0.1:1/mcp/v2?token=secret'
  await assert.rejects(connect(url, 'v2'), error => {
    assert.match(error.message, /http:\/\/127\.0\.0\.1:1\/mcp\/v2/)
    assert.doesNotMatch(inspect(error), /user:password|token=secret/)
    return true
  })
})
