import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { cases } from './cases.mjs'
import { score } from './runner.mjs'

const { positionals, values } = parseArgs({ allowPositionals: true, options: { cloud: { type: 'boolean' } } })
if (positionals.length !== 1) throw new Error('Usage: pnpm eval:rescore <report.json> [--cloud]')
const report = JSON.parse(readFileSync(positionals[0], 'utf8'))
const results = report.results.filter(result => !process.env.EVAL_CASE || result.id === process.env.EVAL_CASE)
const selected = results.map(result => {
  const fixture = cases.find(item => item.id === result.id)
  if (!fixture || fixture.prompt !== result.prompt) throw new Error(`Unknown or changed prompt: ${result.id}`)
  return fixture
})
if (!selected.length || new Set(selected).size !== selected.length) throw new Error('Expected one result per case')

// Historical reports cannot reconstruct handler execution or provider errors.
function rescore(fixture) {
  const { id, calls, answer, findingRules, failures: originalFailures } = results.find(r => r.id === fixture.id)
  const failures = score(fixture, calls, answer, findingRules)
  if (fixture.correction && findingRules === undefined) console.log(`${id} • validator finding unavailable in this report`)
  console.log(`${id} • ${failures.join('; ') || 'passed'}`)
  if (failures.length) process.exitCode = 1
  return { id, calls, answer, findingRules, originalFailures, failures }
}

if (values.cloud) {
  if (typeof report.model !== 'string' || !report.model.trim()
      || typeof report.started !== 'string' || !Number.isFinite(Date.parse(report.started))) {
    throw new Error('Cloud rescoring requires the original model and start timestamp')
  }
  const { withTracing, runExperiment } = await import('./langfuse.mjs')
  const metadata = {
    started: new Date().toISOString(), model: report.model, rescoredFrom: report.started,
  }
  const url = await withTracing(lf => runExperiment(lf, selected, metadata, rescore))
  if (url) console.log(url)
} else {
  selected.forEach(rescore)
}
