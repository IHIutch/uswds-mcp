import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { cases } from './cases.mjs'
import { score } from './score.mjs'

const { positionals } = parseArgs({ allowPositionals: true })
if (positionals.length !== 1) throw new Error('Usage: pnpm eval:rescore <report.json>')
const report = JSON.parse(readFileSync(positionals[0], 'utf8'))
const results = report.results.filter(result => !process.env.EVAL_CASE || result.id === process.env.EVAL_CASE)
const selected = results.map(result => {
  const fixture = cases.find(item => item.id === result.id)
  if (!fixture || fixture.prompt !== result.prompt) throw new Error(`Unknown or changed prompt: ${result.id}`)
  return { fixture, result }
})
if (!selected.length || new Set(results.map(result => result.id)).size !== selected.length) {
  throw new Error('Expected one result per case')
}

// Historical reports cannot reconstruct handler execution or provider errors.
for (const { fixture, result: { id, calls, answer, findingRules } } of selected) {
  const failures = score(fixture, calls, answer, findingRules)
  if (fixture.correction && findingRules === undefined) console.log(`${id} • validator finding unavailable in this report`)
  console.log(`${id} • ${failures.join('; ') || 'passed'}`)
  if (failures.length) process.exitCode = 1
}
