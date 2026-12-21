import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import test from 'node:test'
import { createOpenaiChat } from '@tanstack/ai-openai'
import { cases } from './cases.mjs'
import { connect, evaluate } from './runner.mjs'

const model = process.env.EVAL_MODEL || 'gpt-5.4-mini'
const endpoint = process.env.EVAL_MCP_URL
const selected = cases.filter(fixture => !process.env.EVAL_CASE || fixture.id === process.env.EVAL_CASE)

test('USWDS tool selection', async t => {
  assert.ok(selected.length, 'Unknown EVAL_CASE')
  assert.ok(process.env.OPENAI_API_KEY, 'Set OPENAI_API_KEY for live evals. Offline tests use pnpm test.')
  const mcp = await connect(endpoint)
  t.after(mcp.close)
  const started = new Date().toISOString()
  const path = `.eval-results/${started.replaceAll(':', '-')}.json`
  const results = []
  mkdirSync('.eval-results', { recursive: true })
  console.log(`Model ${model} • ${endpoint ? new URL(endpoint).origin : 'local Worker'} • ${path}`)
  const metadata = {
    started, model, endpoint: endpoint ? new URL(endpoint).origin : 'local',
    tools: mcp.tools.map(tool => tool.name),
  }
  async function run(fixture) {
    const adapter = createOpenaiChat(model, process.env.OPENAI_API_KEY)
    // Stop on provider or network errors instead of spending the rest of the run retrying.
    const result = await evaluate(fixture, adapter, mcp)
    results.push(result)
    writeFileSync(path, JSON.stringify({ ...metadata, results }, null, 2) + '\n')
    await t.test(fixture.id, () => {
      assert.equal(result.failures.length, 0, result.failures.join('; '))
    })
    return result
  }
  if (process.argv.includes('--cloud')) {
    const { withTracing, runExperiment } = await import('./langfuse.mjs')
    const url = await withTracing(lf => runExperiment(lf, selected, metadata, run))
    if (url) console.log(url)
  } else {
    for (const fixture of selected) await run(fixture)
  }
  const passed = results.filter(result => !result.failures.length).length
  console.log(`${passed}/${results.length} passed • ${results.reduce((n, r) => n + r.tokens, 0)} reported tokens`)
})
