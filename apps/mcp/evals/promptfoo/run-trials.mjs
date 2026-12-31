import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { compare } from './trials.mjs'
import { implementation } from './implementation/trials.mjs'
import { validationSuite, summarize } from './validation/cases.mjs'

process.env.PROMPTFOO_DISABLE_TELEMETRY = '1'
process.env.PROMPTFOO_DISABLE_UPDATE = '1'
const apiKey = process.env.OPENAI_API_KEY
delete process.env.OPENAI_API_KEY
const { values: { live, replay, resume, validation: review, 'explicit-v2': explicitV2 } } = parseArgs({ options: {
  validation: { type: 'boolean' },
  'explicit-v2': { type: 'boolean' },
  live: { type: 'boolean' }, replay: { type: 'string' }, resume: { type: 'string' },
} })
if (!!live === !!replay || (live && !apiKey) || (resume && !live)) {
  throw new Error('Choose --replay FILE or --live with OPENAI_API_KEY')
}
if (explicitV2 && (!review || replay || resume)) throw new Error('Use --explicit-v2 only for a new live validation run')

const model = 'gpt-5.4-mini-2026-03-17'
async function complete(body, signal) {
  if (!live) throw new Error('Replay cannot generate new answers')
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', signal, redirect: 'error',
    headers: { authorization: 'Bearer ' + apiKey, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const { error } = await response.json()
    throw new Error('OpenAI HTTP ' + response.status + ' ' + (error?.param ?? '') + ' ' +
      (response.status === 400 ? error.message : error?.code))
  }
  return response.json()
}

mkdirSync('.eval-results', { recursive: true })
const source = replay || resume
const saved = source ? readFileSync(source, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : []
const suite = review ? validationSuite(saved, explicitV2) : implementation
const path = `.eval-results/${suite.name}-${Date.now()}.jsonl`
console.log(model, path)
const rows = []
await compare({ suite, model, complete, saved, replay: !!replay, record(row) {
  appendFileSync(path, JSON.stringify(row) + '\n', { mode: 0o600 })
  rows.push(row)
  console.log(rows.length, row.task, row.arm, row.failures.length ? row.failures.join(', ') : 'pass', row.tokens, 'tokens')
} })
const passes = trials => trials.filter(row => !row.failures.length).length + '/' + trials.length
if (review) console.table(summarize(rows))
else console.table(['none', 'v1', 'v2'].map(arm => {
  const trials = rows.filter(row => row.arm === arm)
  return {
    arm,
    ...Object.fromEntries(Object.keys(suite.tasks).map(task => [task, passes(trials.filter(row => row.task === task))])),
    total: passes(trials),
    tokens: trials.reduce((n, r) => n + r.tokens, 0),
    calls: trials.reduce((n, r) => n + r.calls.length, 0),
    skipped: arm === 'none' ? null : trials.filter(r => !r.calls.length).length,
  }
}))
