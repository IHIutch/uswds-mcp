import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import test from 'node:test'
import { syncDecisions, publish } from '../evals/langfuse-v2.mjs'
import { decisions } from '../evals/rubrics-v2.mjs'
import { cases } from '../evals/cases.mjs'
import { runExperiment, syncDataset, withTracing } from '../evals/langfuse.mjs'

test('Langfuse sync and experiments use the SDK against a local HTTP stand-in', async t => {
  const items = new Map()
  const scores = []
  let dataset
  let traces = 0
  let scoreStatus = 202
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const json = () => JSON.parse(Buffer.concat(chunks).toString())
    res.setHeader('content-type', 'application/json')
    if (path.includes('/datasets/')) {
      if (!dataset) res.statusCode = 404
      res.end(JSON.stringify(dataset ?? { message: 'Not found' }))
    } else if (path.endsWith('/datasets')) {
      dataset = { ...json(), id: 'dataset' }
      res.end(JSON.stringify(dataset))
    } else if (path.endsWith('/dataset-items') && req.method === 'POST') {
      const item = { ...json(), datasetId: dataset.id }
      items.set(item.id, item)
      res.end(JSON.stringify(item))
    } else if (path.endsWith('/dataset-items')) {
      res.end(JSON.stringify({ data: [...items.values()], meta: { totalPages: 1 } }))
    } else if (path.endsWith('/projects')) {
      res.end(JSON.stringify({ data: [{ id: 'project' }] }))
    } else if (path.endsWith('/scores')) {
      res.statusCode = scoreStatus
      if (scoreStatus === 400) return res.end('{"message":"Invalid score"}')
      if (scoreStatus === 207) return res.end('{"accepted":1,"rejected":1,"errors":[{"message":"Rejected"}]}')
      scores.push(...json())
      res.end('{"message":"Accepted"}')
    } else if (path.endsWith('/traces')) {
      traces++
      res.end('{}')
    } else {
      res.statusCode = 400
      res.end(JSON.stringify({ message: path }))
    }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const env = process.env
  t.after(() => { process.env = env })
  process.env = {
    ...env, LANGFUSE_BASE_URL: `http://127.0.0.1:${server.address().port}`,
    LANGFUSE_PUBLIC_KEY: 'pk-lf-test', LANGFUSE_SECRET_KEY: 'sk-lf-test',
  }
  const selected = cases.slice(0, 2)
  const metadata = { model: 'scripted', started: new Date().toISOString() }
  await withTracing(async lf => {
    assert.equal(await syncDataset(lf), cases.length)
    assert.equal(await syncDataset(lf), 0)
    const first = items.values().next().value
    first.input = 'changed'
    await assert.rejects(runExperiment(lf, selected, metadata, assert.fail), /stale/)
    assert.equal(await syncDataset(lf), 1)
    const url = await runExperiment(lf, selected, metadata, async fixture => ({
      answer: fixture.prompt, failures: fixture.id === selected[0].id ? [] : ['Missing call'],
    }))
    assert.match(url, /project/)
    await runExperiment(lf, selected.slice(0, 1), { ...metadata, rescoredFrom: 'prior run' },
      () => ({ failures: [] }))
    scoreStatus = 400
    await assert.rejects(runExperiment(lf, selected, metadata, () => ({ failures: [] })), { statusCode: 400 })
    scoreStatus = 207
    await assert.rejects(runExperiment(lf, selected, metadata, () => ({ failures: [] })), /did not accept all/)
    dataset = undefined
    items.clear()
    assert.equal(await syncDecisions(lf), 6)
    assert.equal(await syncDecisions(lf), 0)
    assert.equal(dataset.name, 'uswds-mcp-v2-decisions-v1')
    const caseId = decisions[0].id
    const trial = { caseId, id: caseId + ':1:B', pairId: caseId + ':1', condition: 'B',
      repetition: 1, answerId: 'opaque', decision: 'pass', scoreVersion: 1 }
    const report = { manifest: metadata, runId: 'local', trials: [trial] }
    await assert.rejects(publish(lf, report), /did not accept all/)
    scoreStatus = 202
    assert.equal((await publish(lf, report)).length, 1)
    assert.equal(scores.pop().name, 'v2_answer_passed')
    items.values().next().value.input = 'stale'
    await assert.rejects(publish(lf, report), /stale/)
  })
  assert.ok(traces > 0)
  for (const score of scores) {
    assert.match(score.traceId, /^[a-f0-9]{32}$/)
    assert.match(score.observationId, /^[a-f0-9]{16}$/)
  }
  assert.deepEqual(scores.map(s => [s.name, s.value]), [
    ['case_passed', 1], ['case_passed', 0], ['calls_and_answer_passed', 1],
  ])
})

test('rescore applies current checks offline and refuses a changed prompt', t => {
  const dir = mkdtempSync(join(tmpdir(), 'uswds-eval-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'report.json')
  const { id, prompt } = cases.find(item => item.id === 'wait')
  const run = (result, ...args) => {
    writeFileSync(file, JSON.stringify({ results: [{ id, prompt, calls: [], ...result }] }))
    return spawnSync(process.execPath, ['evals/rescore.mjs', file, ...args], {
      env: { ...process.env, EVAL_CASE: id }, encoding: 'utf8',
    })
  }
  assert.equal(run({ answer: 'No', failures: ['Old rule'] }).status, 0)
  const incomplete = run({ answer: 'No', failures: [] }, '--cloud')
  assert.equal(incomplete.status, 1)
  assert.match(incomplete.stderr, /original model and start timestamp/)
  const failed = run({ answer: 'Yes', failures: [] })
  assert.equal(failed.status, 1)
  assert.match(failed.stdout, /Answer missing/)
  assert.match(run({ prompt: 'Different question' }).stderr, /changed prompt/)
})
