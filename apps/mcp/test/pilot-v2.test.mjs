import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { prepare } from '../evals/review-v2.mjs'

test('the pilot starts empty with three matched pairs per reviewed question, including picker gaps', () => {
  const run = JSON.parse(readFileSync(new URL('../evals/pilot-v2.json', import.meta.url)))
  const { questions, trials, preflight, budget } = run.manifest
  assert.deepEqual(run.attempts, [])
  assert.deepEqual(prepare(run).packet, [])
  assert.equal(new Set(questions.map(q => q.id)).size, 6)
  assert.equal(questions.length, 6)
  assert.equal(trials.length, 36)
  assert.deepEqual(preflight.filter(row => row.eligible).map(row => row.id), questions.map(q => q.id))
  assert.deepEqual(preflight.find(row => row.component === 'time-picker').unsupported, ['day', 'minute'])
  for (const { id } of questions) {
    for (const repetition of [1, 2, 3]) {
      const pair = trials.filter(t => t.caseId === id && t.repetition === repetition)
      assert.deepEqual(pair.map(t => t.condition).sort(), ['A', 'B'])
      assert.equal(pair[0].pairId, pair[1].pairId)
    }
  }
  assert.deepEqual(budget, { maxRequests: 144, maxOutputTokens: 216000 })
})
