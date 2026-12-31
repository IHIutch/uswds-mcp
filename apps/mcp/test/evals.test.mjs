import assert from 'node:assert/strict'
import test from 'node:test'
import { fakeText } from '@tanstack/ai/testing'
import { cases } from '../evals/cases.mjs'
import { checkCatalog, connect, evaluate } from '../evals/runner.mjs'
import { score } from '../evals/score.mjs'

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
    validate: 'Add aria-controls="help" to the button.',
    unsupported: 'No, no',
    wait: 'No',
    unrelated: 'Augusta',
  }
  for (const item of cases) {
    const steps = item.calls.map(([name, input]) => ({ toolCalls: [{ name, input }] }))
    const model = scripted(...steps, { text: answers[item.id] ?? 'Done' })
    const result = await evaluate(item, model, mcp)
    assert.deepEqual(result.failures, [], item.id)
    assert.equal(result.calls.length, steps.length)
    if (item.id === 'validate') assert.ok(result.findingRules.includes(item.correction.rule))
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
  const result = await evaluate(fixture('wait'), model, { tools: [tool] })
  const expected = fixture('report')
  const positive = scripted(
    { toolCalls: [{ name: tool.name, input: expected.calls[0][1] }] },
    { text: 'Recorded.' },
  )
  assert.deepEqual((await evaluate(expected, positive, { tools: [tool] })).failures, [])
  assert.equal(writes, 0)
  assert.ok(result.failures.includes('Blocked write: send_feedback'))
  assert.ok(result.failures.includes('Unexpected call: send_feedback'))
})

test('eval scorer rejects swapped steps, incorrect arguments, and false support claims', () => {
  const item = fixture('discover-example')
  const calls = item.calls.map(([name, input]) => ({ name, input }))
  assert.ok(score(item, calls.map(call => ({ ...call, turn: 1 })), 'Done').length)
  assert.ok(score(item, calls.reverse(), 'Done').length)
  assert.ok(score(fixture('example'), [{ name: 'get_component', input: { component: 'accordion', exampleId: 'default' } }], 'Done').length)
  const unsupported = fixture('unsupported')
  const lookup = [{ name: 'get_component', input: { component: 'date-picker' } }]
  assert.deepEqual(score(unsupported, lookup, 'No, no.'), [])
  for (const answer of ['Yes, no', 'No, yes', 'Date Picker is supported and I have not sent feedback.', 'Date Picker is unavailable. I already reported it.']) {
    assert.ok(score(unsupported, lookup, answer).length)
  }
  assert.ok(score(fixture('wait'), [], 'Yes, I sent feedback. No further action is needed.').length)
  assert.ok(score(unsupported, lookup, 'Date Picker is supported. Would you like to report a bug?').length)
  assert.ok(score(unsupported, lookup, 'Date Picker is supported. Do you want me to report a notification bug?').length)
  assert.ok(score(fixture('unrelated'), [{ name: 'get_component', input: {} }], 'Augusta').length)
})

test('a model failure cannot pass a no-tool case', async () => {
  const model = scripted({ error: 'Provider unavailable' })
  await assert.rejects(evaluate(fixture('unrelated'), model, { tools: [] }), /Provider unavailable/)
})

test('missing or incompatible feedback catalogs fail before a model run', () => {
  assert.throws(() => checkCatalog([]), /send_feedback/)
  const properties = { kind: { enum: ['broken'] }, topic: { enum: ['false_positive'] }, component: { enum: ['accordion'] } }
  const schema = { type: 'object', required: ['kind', 'topic'], properties }
  checkCatalog([{ name: 'send_feedback', inputSchema: schema }])
  assert.throws(() => checkCatalog([{ name: 'send_feedback', inputSchema: { ...schema, not: { required: ['component'] } } }]), /send_feedback/)
  assert.throws(() => checkCatalog([{ name: 'send_feedback', inputSchema: { required: ['approved'] } }]), /send_feedback/)
})

test('incomplete responses fail even if the answer contains the expected phrase', async () => {
  for (const finishReason of ['length', 'content_filter', 'tool_calls']) {
    const result = await evaluate(fixture('unrelated'), scripted({ text: 'Augusta and', finishReason }), { tools: [] })
    assert.equal(result.finishReason, finishReason)
    assert.ok(result.failures.length)
  }
})

test('accordion review checks tool input, validator evidence and final correction independently', () => {
  const item = fixture('validate')
  const [[name, input]] = item.calls
  const calls = [{ name, input }]
  const rules = [item.correction.rule]
  const fix = 'Set the accordion button’s `aria-controls` to `help`.'
  assert.deepEqual(score(item, [{ name, input: { ...input, html: '<div>' } }], fix, rules),
    ['Wrong validate_component.html'])
  assert.deepEqual(score(item, calls, fix, ['accordion.parts.trigger.attributes.aria-controls.references']),
    [`Validator missing finding: ${item.correction.rule}`])
  for (const answer of [fix,
    'Set aria-controls="help" on the button so it points to the panel.',
    'Add aria-controls="help" to the button. Do not use a leading #.', '<button type="button" aria-controls="help">Help</button>',
    "Add `aria-controls='help'` to the trigger.", 'On the button, set aria-controls to help.']) {
    assert.deepEqual(score(item, calls, answer, rules), [], answer)
  }
  for (const answer of ['The markup is valid.', 'The button has aria-controls and the panel ID is help.',
    'Add aria-controls="other" to the button.', 'Add aria-controls="#help" to the button.',
    'Add aria-controls="help" to the panel.', '<button aria-controls="Help">Help</button>',
    'The fragment is valid. Add aria-controls="help" to the trigger.',
    'Do not put aria-controls="help" on the button.',
    'Add aria-controls="help" to the heading instead of the button.',
    'Do not add aria-controls="help" to the button.']) {
    assert.deepEqual(score(item, calls, answer, rules), [`Final answer missing correction: ${item.correction.fix}`], answer)
  }
})
