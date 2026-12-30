import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('the pilot starts empty with three matched pairs per reviewed question, including picker gaps', () => {
  const run = JSON.parse(readFileSync(new URL('../evals/pilot-v2.json', import.meta.url)))
  const { questions, trials, preflight, budget } = run.manifest
  assert.deepEqual(run.attempts, [])
  assert.equal(run.manifest.model, 'gpt-5.4-mini-2026-03-17')
  assert.deepEqual(questions.map(q => q.targets), [
    ['time-picker'], ['step-indicator'], ['table'], ['radio'], ['data-visualizations'], ['pagination'],
  ])
  assert.equal(new Set(trials.map(t => t.id)).size, 36)
  assert.equal(trials.length, 36)
  assert.deepEqual(preflight.filter(row => row.eligible).map(row => row.id), questions.map(q => q.id))
  assert.deepEqual(preflight.find(row => row.component === 'time-picker').unsupported, ['day', 'minute'])
  for (const { id } of questions) {
    for (const repetition of [1, 2, 3]) {
      const pair = trials.filter(t => t.caseId === id && t.repetition === repetition)
      assert.deepEqual(pair.map(t => t.condition).sort(), ['A', 'B'])
      for (const trial of pair) assert.equal(trial.pairId, `${id}:${repetition}`)
    }
  }
  assert.deepEqual(budget, { maxRequests: 144, maxOutputTokens: 216000 })
})
