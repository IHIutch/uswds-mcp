import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { withLookup } from './lookup.mjs'
import { cases, promptFor, score, system, trial } from './trials.mjs'

process.env.PROMPTFOO_DISABLE_TELEMETRY = '1'
process.env.PROMPTFOO_DISABLE_UPDATE = '1'
const { values: { live, replay } } = parseArgs({ options: {
  live: { type: 'boolean' }, replay: { type: 'string' },
} })
const apiKey = process.env.OPENAI_API_KEY
if (Boolean(live) === Boolean(replay) || (live && !apiKey)) {
  throw new Error('Choose --replay FILE or --live with OPENAI_API_KEY')
}
const model = 'gpt-5.4-mini-2026-03-17'
const schedule = Object.keys(cases).flatMap((task, index) => {
  const arms = index % 2 === 0 ? ['none', 'lookup'] : ['lookup', 'none']
  return arms.map(arm => ({ task, arm, prompt: promptFor(task), system, model }))
})
if (replay) {
  const saved = readFileSync(replay, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  if (saved.length !== schedule.length || saved.some((row, index) =>
    Object.entries(schedule[index]).some(([key, value]) => row[key] !== value))) {
    throw new Error('Saved schedule, model or prompts differ')
  }
  for (const row of saved) console.log(row.task, row.arm, score(row.task, row))
} else {
  const { default: promptfoo } = await import('promptfoo')
  mkdirSync('.eval-results', { recursive: true })
  const path = `.eval-results/validation-${Date.now()}.jsonl`
  await withLookup(async ({ tool, call }) => {
    const run = await promptfoo.evaluate({
      description: 'USWDS static Accordion review with and without MCP lookup',
      prompts: ['{{prompt}}'],
      tests: schedule.map(row => ({ description: row.task + ' / ' + row.arm, vars: row })),
      providers: [async (prompt, { vars }) => {
        const result = await trial({
          prompt, tool: vars.arm === 'lookup' ? tool : undefined, call,
          async complete(messages, tools, signal) {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST', redirect: 'error', signal,
              headers: { authorization: 'Bearer ' + apiKey, 'content-type': 'application/json' },
              body: JSON.stringify({
                model, messages, tools, store: false, reasoning_effort: 'none', max_completion_tokens: 1500,
                ...(tools && { parallel_tool_calls: false }),
              }),
            })
            if (!response.ok) throw new Error('OpenAI HTTP ' + response.status)
            return response.json()
          },
        })
        const failures = score(vars.task, result)
        appendFileSync(path, JSON.stringify({ ...vars, ...result, failures }) + '\n', { mode: 0o600 })
        return { output: failures.length ? failures.join(', ') : 'pass' }
      }],
      defaultTest: { assert: [{ type: 'equals', value: 'pass' }] },
      writeLatestResults: false,
    }, { cache: false, maxConcurrency: 1, showProgressBar: false })
    const summary = await run.toEvaluateSummary()
    console.log(`${summary.stats.successes}/${schedule.length} passed. Report: ${path}`)
    const errors = summary.results.filter(result => result.error && !result.response?.output)
    if (errors.length) throw new Error(errors.map(result => result.error).join('\n'))
  })
}
