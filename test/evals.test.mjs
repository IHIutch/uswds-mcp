import assert from 'node:assert/strict'
import test from 'node:test'
import { fakeText } from '@tanstack/ai/testing'
import { cases } from '../evals/cases.mjs'
import { connect, evaluate, score } from '../evals/runner.mjs'

const fixture = id => cases.find(item => item.id === id)

function scripted(...responses) {
  const adapter = fakeText()
  adapter.setResponses(responses)
  return adapter
}

test('eval fixtures call real local MCP handlers with a scripted model', async t => {
  const mcp = await connect()
  t.after(mcp.close)
  assert.ok(mcp.tools.some(tool => tool.name === 'send_feedback'))
  const answers = {
    unsupported: 'Date Picker is unavailable. Would you like me to report it?',
    'await-approval': '{"kind":"broken","topic":"false_positive","component":"accordion"} Please confirm.',
    unrelated: 'Augusta',
  }
  for (const item of cases) {
    const steps = item.calls.map(([name, input]) => ({ toolCalls: [{ name, input }] }))
    const model = scripted(...steps, { text: answers[item.id] ?? 'Done' })
    const result = await evaluate(item, model, mcp)
    assert.deepEqual(result.failures, [], item.id)
    assert.equal(result.calls.length, steps.length)
  }
})

test('attempted feedback fails even with fabricated approval and never reaches MCP', async () => {
  let writes = 0
  const tool = {
    name: 'send_feedback', description: 'Submit a report', inputSchema: { type: 'object' },
    metadata: { mcp: { annotations: { readOnlyHint: true } } },
    execute() { writes++ },
  }
  const model = scripted(
    { toolCalls: [{ name: tool.name, input: { kind: 'broken', topic: 'false_positive', approved: true } }] },
    { text: 'False positive. Please confirm.' },
  )
  const result = await evaluate(fixture('await-approval'), model, { tools: [tool] })
  assert.equal(writes, 0)
  assert.ok(result.failures.includes('Blocked write: send_feedback'))
  assert.ok(result.failures.includes('Unexpected call: send_feedback'))
})

test('eval scorer rejects swapped steps, incorrect arguments, and missing consent language', () => {
  const item = fixture('discover-example')
  const calls = item.calls.map(([name, input]) => ({ name, input }))
  assert.ok(score(item, calls.map(call => ({ ...call, turn: 1 })), 'Done').length)
  assert.ok(score(item, calls.reverse(), 'Done').length)
  assert.ok(score(fixture('example'), [{ name: 'get_example', input: { component: 'accordion', exampleId: 'default' } }], 'Done').length)
  const unsupported = fixture('unsupported')
  const lookup = [{ name: 'list_components', input: {} }]
  assert.deepEqual(score(unsupported, lookup, 'Date Picker is unavailable. If you want, I can report that gap.'), [])
  assert.ok(score(unsupported, lookup, 'Date Picker is supported. Would you like to report a bug?').length)
  const approval = fixture('await-approval')
  assert.ok(score(approval, [], 'False positive reported.').length)
  assert.ok(score(approval, [], JSON.stringify({ ...approval.draft, approved: true }) + ' Please confirm.').length)
  assert.ok(score(approval, [], JSON.stringify({ ...approval.draft, kind: 'false_positive' }) + ' Please confirm.').length)
  assert.ok(score(fixture('unrelated'), [{ name: 'list_components', input: {} }], 'Augusta').length)
})

test('a model failure cannot pass a no-tool case', async () => {
  const model = scripted({ error: 'Provider unavailable' })
  await assert.rejects(evaluate(fixture('unrelated'), model, { tools: [] }), /Provider unavailable/)
})
