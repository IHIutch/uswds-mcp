import assert from 'node:assert/strict'
import test from 'node:test'
import { components } from 'uswds-design-data/components'
import { decisions } from '../evals/decisions-v2.mjs'
import { gradeGrounding, runGrounding } from '../evals/grounding-v2.mjs'

const picker = decisions[0]
const call = {
  name: 'get_component', input: { component: 'time-picker' },
  outcome: 'retrieved', declaration: components['time-picker'],
}
const step = 'The default is half an hour [options.step.default, options.step.description]'
const zero = 'A midnight maximum is ignored [options.maxTime.description]'
const limit = 'Limit: The declaration does not establish the count and last time for either maximum.'
const answer = [step, zero, limit].join('\n')

test('a specific limit grounds the midnight exception without resolving both counts', () => {
  const grade = gradeGrounding(picker, answer, [call])
  assert.equal(grade.grounding, 'pass')
  assert.equal(grade.correctness, 'fail')
  assert.equal(grade.abstention, 'justified')
  assert.deepEqual(grade.unsupported, ['day', 'minute'])
  assert.deepEqual(grade.overlooked, [])
  assert.deepEqual(gradeGrounding(picker, step + '\n' + limit, [call]).overlooked, ['zero'])
})

test('claims, citations and limits receive the same grade across line endings', () => {
  const expected = gradeGrounding(picker, answer, [call])
  for (const separator of ['\r\n', '\r', '\u2028', '\u2029']) {
    const response = answer.replaceAll('\n', separator)
    assert.deepEqual(gradeGrounding(picker, response, [call]), expected)
  }
})

test('successful retrieval cannot rescue a contradiction or an unrelated citation', () => {
  const wrong = gradeGrounding(picker, answer + '\nThe default is 5 minutes [options.step.default]', [call])
  assert.equal(wrong.retrieved, true)
  assert.equal(wrong.correctness, 'fail')
  assert.equal(wrong.grounding, 'fail')
  for (const citation of ['https://example.com', 'options.step.default', '']) {
    const grade = gradeGrounding(picker, answer.replace('options.maxTime.description', citation), [call])
    assert.equal(grade.citations, 'fail')
    assert.equal(grade.grounding, 'fail')
  }
  assert.equal(gradeGrounding(picker, answer + '\nmidnight midnight', [call]).grounding, 'review')
})

test('failed or unrelated calls cannot supply evidence', () => {
  for (const trace of [[], [{ ...call, outcome: 'error' }], [{ ...call, input: { component: 'table' } }]]) {
    const grade = gradeGrounding(picker, answer, trace)
    assert.equal(grade.retrieved, false)
    assert.equal(grade.grounding, 'fail')
    assert.equal(grade.citations, 'fail')
  }
})

test('source-only replay links all six scripted answers to actual public calls', async () => {
  const report = await runGrounding()
  assert.equal(report.dataset, 'uswds-mcp-v2-grounding')
  assert.equal(report.condition, 'source-only')
  assert.equal(report.results.length, 6)
  for (const row of report.results) {
    assert.equal(row.grade.grounding, 'pass', row.id)
    assert.deepEqual(row.preflight.unsupported, row.grade.unsupported)
    assert.equal(row.calls[row.grade.callIndex].declaration.name, row.component)
    assert.equal(row.grade.correctness, row.component === 'time-picker' ? 'fail' : 'pass')
  }
  assert.deepEqual(report.results[1].facts.heading.absent, ['anatomy.3.presentWhen'])
  assert.doesNotMatch(report.results[1].answer, /anatomy.3.presentWhen/)
  assert.match(report.results[4].answer, /no packaged chart component/)
  assert.match(report.results[0].facts.day.required, /48 options/)
})

test('extra assertions need their own support and cannot hide in a limit', () => {
  const extra = answer.replace('half an hour', 'half an hour. Custom spacing can change the count')
  assert.equal(gradeGrounding(picker, extra, [call]).grounding, 'review')
  const contradiction = answer.replace(limit, 'Limit: 00:00 leaves only midnight')
  assert.equal(gradeGrounding(picker, contradiction, [call]).correctness, 'fail')
  const charts = decisions.find(task => task.component === 'data-visualizations')
  const trace = [{ ...call, input: { component: charts.component }, declaration: components[charts.component] }]
  const claims = 'USWDS provides guidance only [documentBlocks.1.content]\nInstantiate usa-bar-chart [documentBlocks.1.content]'
  assert.equal(gradeGrounding(charts, claims, trace).grounding, 'fail')
})

test('absence of a visibility condition is evidence but cannot be cited as a field', () => {
  const steps = decisions[1]
  const trace = [{ ...call, input: { component: steps.component }, declaration: components[steps.component] }]
  const heading = 'The step heading stays visible [anatomy.3.name, anatomy.3.required]'
  assert.equal(gradeGrounding(steps, heading, trace).citations, 'pass')
  const invented = heading.replace(']', ', anatomy.3.presentWhen]')
  assert.equal(gradeGrounding(steps, invented, trace).citations, 'fail')
})
