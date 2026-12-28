import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { runPairs } from '../evals/trials-v2.mjs'
import { decisions } from '../evals/decisions-v2.mjs'

export async function record(t) {
  const dir = mkdtempSync(tmpdir() + '/review-v2-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = dir + '/saved.json'
  await runPairs({ path, decisionSuite: true, seed: 'offline' })
  return JSON.parse(readFileSync(path))
}

test('record the six reviewed questions with evidence before blind review', async t => {
  const run = await record(t)
  assert.deepEqual(run.manifest.questions.map(q => q.prompt), decisions.map(d => d.prompt))
  assert.equal(run.attempts.length, 36)
  assert.deepEqual(run.manifest.preflight[0].unsupported, ['day', 'minute'])
})

import { prepare, compare } from '../evals/review-v2.mjs'

test('blind packet hides traces, binds reviews to answers and retains disagreements', async t => {
  const run = await record(t)
  const { packet, key } = prepare(run)
  assert.equal(packet.length, 36)
  assert.deepEqual(Object.keys(packet[0]), ['id', 'task', 'rubric', 'answer'])
  assert.ok(packet[0].rubric.facts)
  assert.ok(!prepare(run).packet.some(p => p.id === packet[0].id))
  const { id, rubric } = packet[0]
  const claims = Object.fromEntries(Object.keys(rubric.facts).map(k =>
    [k, { status: 'present', reason: 'Matches the reference' }]))
  const pass = { claims, errors: [], accessibility: false }
  const fail = { ...pass, errors: ['Invented fallback'], accessibility: true }
  const grades = { [id]: { reviews: [pass, fail] } }
  const row = () => compare(run, key, grades).trials.find(r => r.answerId === id)
  assert.equal(row().reason, 'disputed')
  grades[id].reviews = [fail, { ...fail, errors: ['Invented option'] }]
  assert.equal(row().reason, 'disputed')
  grades[id].adjudication = { ...fail, rationale: 'Unsupported fallback' }
  assert.equal(row().decision, 'fail')
  assert.equal(row().original.decision, 'pass')
  assert.deepEqual(row().review, grades[id])
  run.attempts[0].answer = 'Changed'
  assert.throws(row, /changed/)
})

test('case weighting, skipped calls, missing evidence, costs and diagnostic isolation', async t => {
  const run = await record(t)
  // One +100 case, three pairs averaging -1/3, remaining pairs incomplete.
  run.attempts = run.attempts.slice(0, 2).concat(run.attempts.slice(6, 12))
  for (const a of run.attempts) {
    if (a.condition === 'A' && a.caseId.endsWith('time-picker') ||
        a.condition === 'B' && a.id.endsWith(':1:B') && a.caseId.endsWith('indicator')) a.answer = ''
    if (a.condition === 'B' && a.caseId.endsWith('indicator')) {
      a.calls = []
      a.contextBytes = 0
    }
    a.tokens = null
  }
  const { key } = prepare(run)
  const report = compare(run, key)
  assert.ok(Math.abs(report.deltaPP - 100 / 3) < 1e-10)
  assert.deepEqual(report.counts, { improved: 1, regressed: 1, tied: 2, incomplete: 14, excluded: 0 })
  assert.equal(report.skipped.length, 3)
  assert.deepEqual(report.B.supported, { count: 2, total: 13 })
  assert.equal(report.B.tokens.perPass, null)
  assert.equal(report.cases[0].A.calls.perPass, null)
  assert.equal(report.B.cost.total, null)
  assert.equal(compare(run, key, {}, { judge: [0], browser: [1], diagnostic: [1] }).deltaPP, report.deltaPP)
  delete run.attempts.find(a => a.calls.length).calls[0].declaration
  delete run.manifest.preflight
  const historical = compare(run, prepare(run).key)
  assert.match(historical.warnings.join(), /historical evidence/)
  assert.equal(historical.B.retrieved.count, 1)
  assert.equal(historical.B.supportUnknown, 4)
  assert.match(historical.warnings.join(), /preflight/)
  assert.equal(historical.deltaPP, report.deltaPP)
  run.manifest.questions[0].prompt += '?'
  assert.throws(() => prepare(run), /stale/)
})

test('separates exclusions and failures, includes failed costs and reviews accessibility', async t => {
  const run = await record(t)
  run.manifest.preflight[1].eligible = false
  const a = run.attempts.find(r => r.condition === 'A')
  const b = run.attempts.find(r => r.condition === 'B')
  const failed = run.attempts.find(r => r.condition === 'B' && r.pairId !== b.pairId)
  failed.status = 'task-failure'
  for (const row of run.attempts) row.cost = 2
  const { key } = prepare(run)
  const claims = Object.fromEntries(Object.keys(decisions[0].facts).map(k =>
    [k, { status: 'present', reason: 'Matches reference' }]))
  const grades = Object.fromEntries([a, b].map(r => [key.answers[r.id].id,
    { reviews: [{ claims, errors: [], accessibility: r === b }] }]))
  const report = compare(run, key, grades)
  assert.equal(report.counts.excluded, 3)
  assert.ok(report.trials.find(r => r.reason === 'unresolved reference').original)
  assert.equal(report.cases[0].B.cost.perPass, 6)
  assert.equal(report.pairs[0].accessibilityRegression, true)
  assert.equal(report.cases[0].B.valid.count, 3)
  assert.equal(report.B.premiseHandled.count, 3)
  assert.equal(report.cases[1].deltaPP, null)
  assert.throws(() => compare(run, key, { unknown: {} }), /Unknown/)
})
