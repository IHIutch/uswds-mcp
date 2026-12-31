import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { cases } from '../evals/cases.mjs'

test('rescore applies current checks offline and refuses a changed prompt', t => {
  const dir = mkdtempSync(join(tmpdir(), 'uswds-eval-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'report.json')
  const { id, prompt } = cases.find(item => item.id === 'wait')
  const entry = fileURLToPath(new URL('../evals/rescore.mjs', import.meta.url))
  const run = result => {
    writeFileSync(file, JSON.stringify({ results: [{ id, prompt, calls: [], ...result }] }))
    return spawnSync(process.execPath, [entry, file], {
      env: { ...process.env, EVAL_CASE: id }, encoding: 'utf8',
    })
  }
  assert.equal(run({ answer: 'No', failures: ['Old rule'] }).status, 0)
  const failed = run({ answer: 'Yes', failures: [] })
  assert.equal(failed.status, 1)
  assert.match(failed.stdout, /Answer missing/)
  assert.match(run({ prompt: 'Different question' }).stderr, /changed prompt/)
})
