import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { fakeText } from '@tanstack/ai/testing'
import { components } from 'uswds-design-data/components'
import { runPairs } from '../evals/trials-v2.mjs'

function options(t) {
  const dir = mkdtempSync(`${tmpdir()}/trials-`)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return { path: dir + '/run.json', seed: 'replay', caseId: 'v2-time-picker' }
}

test('dry run saves three reproducible pairs per question with real evidence and separate usage', async t => {
  const config = options(t)
  delete config.caseId
  await runPairs(config)
  const { manifest, attempts } = JSON.parse(readFileSync(config.path))
  assert.equal(manifest.seed, 'replay')
  assert.equal(new Set(manifest.trials.map(x => x.id)).size, 12)
  assert.equal(attempts.length, 12)
  for (let i = 0; i < attempts.length; i += 2) {
    const [a, b] = attempts.slice(i, i + 2).sort((x, y) => x.condition.localeCompare(y.condition))
    assert.equal(a.pairId, b.pairId)
    assert.equal(a.condition, 'A')
    assert.equal(b.condition, 'B')
    assert.equal(a.calls.length, 0)
    assert.equal(a.status, 'completed')
    assert.equal(b.status, 'completed')
    assert.ok(b.tokens > 0)
    assert.equal(b.finishReason, 'stop')
    if (b.caseId === 'v2-radio-recovery') {
      assert.deepEqual(b.calls.map(c => c.outcome), ['rejected', 'retrieved'])
      assert.equal(b.selection.recovered, true)
      assert.equal(b.selection.extraCalls, 1)
      assert.equal(b.selection.firstValid, false)
    } else {
      assert.deepEqual(b.calls[0].declaration, components['time-picker'])
      assert.equal(b.contextBytes, Buffer.byteLength(JSON.stringify(components['time-picker'])))
    }
  }
  const replay = await runPairs({ ...config, path: config.path + '.other' })
  assert.deepEqual(replay.manifest.trials, manifest.trials)
})

test('resume retries only infrastructure failures and keeps each attempt', async t => {
  const config = options(t)
  let count = 0
  function adapterFor() {
    const adapter = fakeText()
    count++
    adapter.setResponses([count === 2 ? { error: 'private provider message' }
      : count === 1 ? { text: 'Partial', finishReason: 'length' } : { text: '30 minutes.' }])
    return adapter
  }
  const first = await runPairs({ ...config, adapterFor })
  assert.deepEqual(first.attempts.map(a => a.status), ['task-failure', 'infrastructure'])
  assert.doesNotMatch(readFileSync(config.path, 'utf8'), /private provider/)
  const resume = { path: config.path, resume: true, adapterFor }
  await assert.rejects(runPairs({ ...resume, seed: 'changed' }), /manifest/)
  const { attempts } = await runPairs(resume)
  assert.equal(count, 7)
  assert.equal(attempts[1].id, attempts[2].id)
  assert.equal(attempts[2].status, 'completed')
  assert.equal(new Set(attempts.map(a => a.id)).size, 6)
  await runPairs(resume)
  assert.equal(count, 7)
})

test('sessions share only the prompt and settings, B may skip the lookup', async t => {
  const requests = []
  const report = await runPairs({ ...options(t), adapterFor() {
    const adapter = fakeText()
    adapter.setResponses([({ request }) => {
      requests.push(request)
      return { text: '30 minutes.' }
    }])
    return adapter
  } })
  assert.equal(new Set(requests.map(r => r.threadId)).size, 6)
  for (const [i, request] of requests.entries()) {
    const trial = report.attempts[i]
    const available = trial.condition === 'B'
    assert.deepEqual(request.messages.map(m => m.content), [report.manifest.questions[0].prompt])
    assert.deepEqual(request.systemPrompts, ['Answer concisely.'])
    assert.deepEqual((request.tools ?? []).map(t => t.name), available ? ['get_component'] : [])
    assert.equal(trial.selection.category, available ? 'skipped' : 'unavailable')
    assert.equal(trial.status, 'completed')
  }
})

test('parallel calls respect the execution cap and do not imply recovery', async t => {
  const report = await runPairs({ ...options(t), adapterFor(_, condition) {
    const adapter = fakeText()
    const toolCalls = ['table', 'time-picker', 'radio', 'table', 'radio'].map(component =>
      ({ name: 'get_component', input: { component } }))
    adapter.setResponses([...(condition === 'B' ? [{ toolCalls }] : []), { text: 'Done' }])
    return adapter
  } })
  const b = report.attempts.find(a => a.condition === 'B')
  assert.equal(b.status, 'task-failure')
  assert.equal(b.calls[4].outcome, 'limit')
  assert.equal(b.selection.firstSelected, false)
  assert.equal(b.selection.firstValid, true)
  assert.equal(b.selection.eventualSelected, true)
  assert.equal(b.selection.recovered, false)
})

test('opt-in CLI preflights locally and stops at the first provider failure without retries', async t => {
  const { createServer } = await import('node:http')
  const { execFile } = await import('node:child_process')
  const { promisify } = await import('node:util')
  const requests = []
  const server = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    requests.push(JSON.parse(body))
    if (requests.length === 1) return response.writeHead(503).end('private error')
    const failed = requests.length > 2
    const event = { type: failed ? 'response.failed' : 'response.completed', response: {
      model: failed ? env.EVAL_MODEL : 'other-2026-01-01',
      error: failed ? { message: 'private error', code: 'server_error' } : null,
      output: [], usage: { input_tokens: 2, output_tokens: 1, total_tokens: 3 },
    } }
    response.writeHead(200, { 'Content-Type': 'text/event-stream' }).end(`data: ${JSON.stringify(event)}\n\n`)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const env = {
    ...process.env, OPENAI_BASE_URL: `http://127.0.0.1:${server.address().port}/v1`,
    EVAL_MODEL: 'test-2026-01-01', OPENAI_API_KEY: 'dummy',
  }
  const cwd = new URL('../', import.meta.url)
  const args = ['evals/trials-v2.mjs', '--case', 'v2-time-picker', '--seed', 'demo', '--live']
  let path
  const run = args => promisify(execFile)(process.execPath, args, { cwd, env })
  await assert.rejects(run(args), error => {
    assert.match(error.stdout, /24 requests, 36000 output tokens/)
    assert.match(error.stdout, /infrastructure/)
    path = new URL(error.stdout.split(' • ')[1], cwd)
    t.after(() => rmSync(path))
    const report = JSON.parse(readFileSync(path))
    assert.equal(report.manifest.host.provider, env.OPENAI_BASE_URL)
    return true
  })
  assert.equal(requests.length, 1)
  await assert.rejects(run(['evals/trials-v2.mjs', '--resume', path.pathname, '--live']), error => {
    assert.match(error.stdout, /model mismatch/)
    return true
  })
  assert.equal(requests.length, 2)
  const retry = JSON.parse(readFileSync(path)).attempts[1]
  assert.deepEqual(retry.models, ['other-2026-01-01'])
  assert.equal(retry.status, 'infrastructure')
  assert.equal(retry.tokens, 3)
  await assert.rejects(run(['evals/trials-v2.mjs', '--resume', path.pathname, '--live']))
  const failed = JSON.parse(readFileSync(path)).attempts[2]
  assert.equal(failed.status, 'infrastructure')
  assert.equal(failed.tokens, 3)
  assert.doesNotMatch(JSON.stringify(failed), /private error/)
  assert.equal(requests[0].store, false)
  assert.equal(requests[0].max_output_tokens, 1500)
  assert.ok(requests[0].prompt_cache_key)
  assert.doesNotMatch(JSON.stringify(requests[0]), /v2-time-picker|30 minutes|radio-buttons/)
})

test('turn exhaustion preserves usage for exactly the four model requests', async t => {
  const report = await runPairs({ ...options(t), adapterFor(_, condition) {
    const adapter = fakeText()
    const step = { toolCalls: [{ name: 'get_component', input: { component: 'table' } }] }
    adapter.setResponses(condition === 'A' ? [{ text: 'Done' }] : Array(5).fill(step))
    return adapter
  } })
  const b = report.attempts.find(a => a.condition === 'B')
  assert.equal(b.status, 'task-failure')
  assert.equal(b.calls.length, 4)
  assert.equal(b.usage.length, 4)
  assert.equal(b.tokens, b.usage.reduce((sum, turn) => sum + turn.totalTokens, 0))
})
