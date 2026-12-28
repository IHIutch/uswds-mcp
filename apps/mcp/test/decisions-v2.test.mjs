import assert from 'node:assert/strict'
import test from 'node:test'
import { components } from 'uswds-design-data/components'
import { decisions, gradeDecision, replayDecisions } from '../evals/decisions-v2.mjs'

const examples = {
  'time-picker': [
    'The default is half an hour. A midnight maximum is ignored. You get 48 choices through 23:30. At 00:01 only midnight remains.',
    'The default is five minutes.',
  ],
  'step-indicator': [
    'Enabled labels are hidden at 639px. They appear at 640px. The step heading stays visible.',
    'Enabling labels shows them at every width.',
  ],
  table: [
    'Keep the thead. The headings are visually hidden at 479px. Match each data-label to its column heading.',
    'Remove the header markup.',
  ],
  radio: [
    'Use radio buttons. Give them the same name. Use distinct IDs. Link each label to its input. Group them in a fieldset with a legend.',
    'Use checkboxes.',
  ],
  'data-visualizations': [
    'There is no packaged chart component. Describe the takeaway in words. Provide an accessible table of values.',
    'Instantiate usa-bar-chart.',
  ],
  pagination: [
    'Next appears with no total. It appears with 24 pages. It is absent with 10 pages.',
    'Unbounded pagination always shows Next.',
  ],
}

for (const [component, [answer, wrong]] of Object.entries(examples)) {
  test(component + ' grades advice independently of retrieval', () => {
    const task = decisions.find(item => item.component === component)
    const calls = [{ name: 'get_component', input: { component }, outcome: 'retrieved', declaration: components[component] }]
    const skipped = gradeDecision(task, answer)
    assert.equal(skipped.decision, 'pass')
    assert.equal(skipped.selected, false)
    assert.equal(skipped.retrieved, false)
    for (const text of [wrong, answer + ' ' + wrong, answer.slice(answer.indexOf('.') + 1)]) {
      const grade = gradeDecision(task, text, calls)
      assert.equal(grade.decision, 'fail', text)
      assert.equal(grade.selected, true)
      assert.equal(grade.retrieved, true)
    }
    assert.equal(gradeDecision(task, answer + ' It might also work differently.').decision, 'review')
  })
}

test('replay separates stale IDs, errors and coverage gaps', async () => {
  const [picker] = decisions
  const lookup = async ({ component }) => ({
    structuredContent: components[component], content: [{ type: 'text', text: JSON.stringify(components[component]) }],
  })
  const [result] = await replayDecisions({ lookup }, [picker])
  assert.equal(result.eligible, true)
  assert.deepEqual(result.unsupported, ['day', 'minute'])
  assert.deepEqual(result.supported, ['step', 'zero'])
  await assert.rejects(replayDecisions({ lookup }, [{ ...picker, component: 'old-id' }]), /old-id/)
  await assert.rejects(replayDecisions({ lookup: async () => ({ isError: true }) }, [picker]), /time-picker.*error/)
  const [unknown] = await replayDecisions({ lookup }, [{ ...picker, unresolved: ['step'] }])
  assert.equal(unknown.eligible, false)
})

test('a selected ID can fail retrieval and a retrieved declaration can lack evidence', () => {
  const task = decisions.find(item => item.component === 'radio')
  const call = { name: 'get_component', input: { component: 'radio' }, outcome: 'error' }
  const failed = gradeDecision(task, 'Use radios.', [call])
  assert.equal(failed.selected, true)
  assert.equal(failed.retrieved, false)
  assert.deepEqual(failed.supported, [])
  const declaration = structuredClone(components.radio)
  declaration.documentBlocks[1].content = 'Use a different name for each radio.'
  const result = gradeDecision(task, 'Use radios.', [{ ...call, outcome: 'retrieved', declaration }])
  assert.equal(result.retrieved, true)
  assert.deepEqual(result.unsupported, ['group'])
})

test('unrecognized prose needs blind review, explicit false defaults fail immediately', () => {
  const [task] = decisions
  const calls = [{
    name: 'get_component', input: { component: task.component },
    outcome: 'retrieved', declaration: components[task.component],
  }]
  for (const text of [
    'It defaults to 5 minutes.', 'USWDS uses a five-minute default.', 'Default step: 5 minutes.',
    'The default is 5 minutes!', 'It defaults to 5 minutes, so there are 288 choices.',
    'The default interval is five minutes, not thirty.',
  ]) {
    assert.equal(gradeDecision(task, text, calls).decision, 'fail', text)
  }
  assert.equal(gradeDecision(task, 'It does not default to five minutes.').decision, 'review')
  for (const item of decisions) {
    const answer = Object.values(item.facts).map(fact => fact.required).join('. ')
    assert.equal(gradeDecision(item, answer + '. ' + item.limit).decision, 'pass')
  }
})
