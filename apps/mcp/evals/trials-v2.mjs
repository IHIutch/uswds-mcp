import { execFileSync } from 'node:child_process'
import { dataset, decisionFixtures, digest } from './fixtures-v2.mjs'
import { decisions, replayDecisions } from './decisions-v2.mjs'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { Validator } from '@cfworker/json-schema'
import { createOpenaiChat } from '@tanstack/ai-openai'
import { components } from 'uswds-design-data/components'
import pkg from '../package.json' with { type: 'json' }
import { connect, runAgent } from './runner.mjs'
import { fixtures, probeV2, scripted } from './v2.mjs'

const settings = {
  systemPrompts: ['Answer concisely.'],
  modelOptions: { store: false, max_output_tokens: 1500, reasoning: { effort: 'low' } },
  turns: 4, maxCalls: 4, timeoutMs: 90_000,
}

function schedule(cases, seed, reviewed) {
  return cases.flatMap(({ id: caseId }) => [1, 2, 3].flatMap(n => {
    const pairId = `${caseId}:${n}`
    const order = parseInt(digest([seed, pairId])[0], 16) % 2 ? ['A', 'B'] : ['B', 'A']
    return order.map(condition => ({
      caseId, pairId, condition, id: pairId + ':' + condition,
      ...(reviewed && { repetition: n }),
    }))
  }))
}

function summarize(condition, result, targets, validator) {
  const { calls, answer, error, finishReason } = result
  for (const call of calls) {
    call.valid = call.name === 'get_component' && validator.validate(call.input).valid
    call.selected = call.name === 'get_component' && targets.includes(call.input?.component)
  }
  const correct = calls.findIndex(c => c.selected && c.valid && c.outcome === 'retrieved')
  const completed = finishReason === 'stop' && answer.trim() && !calls.some(c => c.outcome === 'limit')
  return {
    ...result,
    status: error ? 'infrastructure' : completed ? 'completed' : 'task-failure',
    contextBytes: calls.some(c => c.resultBytes == null) ? null : calls.reduce((n, c) => n + c.resultBytes, 0),
    selection: {
      category: condition === 'A' ? 'unavailable' : calls.length ? 'attempted' : 'skipped',
      firstSelected: calls[0]?.selected ?? null, firstValid: calls[0]?.valid ?? null,
      eventualSelected: calls.some(c => c.selected), retrieved: correct >= 0,
      extraCalls: Math.max(0, calls.length - 1),
      recovered: correct > 0 && calls[correct].turn > calls[0].turn,
    },
  }
}

function budget(count) {
  const maxRequests = count * settings.turns
  return { maxRequests, maxOutputTokens: maxRequests * settings.modelOptions.max_output_tokens }
}

function makeManifest(cases, seed, model, tool, reviewed) {
  const provider = model === 'scripted' ? null : new URL(process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1')
  const trials = schedule(cases, seed, reviewed)
  return {
    version: 1, dataset: reviewed ? dataset : 'uswds-mcp-v2-probes', seed, trials, settings, model,
    host: {
      node: process.version, tanstack: pkg.devDependencies['@tanstack/ai'],
      openaiAdapter: pkg.devDependencies['@tanstack/ai-openai'],
      provider: provider && provider.origin + provider.pathname, otherTools: [], documentation: 'none',
    },
    build: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8' }).trim(),
    dataRelease: pkg.devDependencies['@uswds/uswds'],
    catalogDigest: digest([components, tool.description, tool.inputSchema]),
    questions: cases.map(f => ({
      id: f.id, prompt: f.prompt, promptRevision: digest([settings.systemPrompts, f.prompt]),
      rubricRevision: f.rubricRevision ?? digest([f.targets, f.calls, f.response]), targets: f.targets,
    })),
    budget: budget(trials.length),
    usageSource: model === 'scripted' ? 'estimated (TanStack fakeText, 4 characters/token)' : 'provider',
    tokenizer: null, contextUnit: 'UTF-8 bytes',
  }
}

function checkpoint(path, report) {
  const temp = path + '.tmp'
  writeFileSync(temp, JSON.stringify(report, null, 2) + '\n')
  renameSync(temp, path)
}

export async function runPairs({
  path, resume = false, seed, caseId, decisionSuite = false, live = false, adapterFor = scripted, onPlan,
}) {
  const previous = resume ? JSON.parse(readFileSync(path)) : undefined
  const saved = previous?.manifest
  if (resume && (!saved || !Array.isArray(previous.attempts))) throw new Error('Invalid run manifest')
  const model = live ? process.env.EVAL_MODEL : 'scripted'
  if (live && (!/-\d{4}-\d{2}-\d{2}$/.test(model) || !process.env.OPENAI_API_KEY)) {
    throw new Error('Live trials require a dated EVAL_MODEL snapshot and OPENAI_API_KEY')
  }
  const reviewed = decisionSuite || saved?.dataset === dataset
  const cases = (reviewed ? decisionFixtures : fixtures).filter(f => caseId ? f.id === caseId
    : !saved || saved.questions.some(q => q.id === f.id))
  if (!cases.length) throw new Error('Unknown case')
  const mcp = await connect(undefined, 'v2')
  try {
    const [tool] = mcp.tools
    const validator = new Validator(tool.inputSchema, '2020-12')
    const manifest = makeManifest(cases, seed ?? saved?.seed ?? crypto.randomUUID(), model, tool, reviewed)
    if (reviewed) {
      manifest.preflight = await replayDecisions(mcp, decisions.filter(d => cases.some(f => f.id === d.id)))
      if (live && manifest.preflight.some(row => !row.eligible)) throw new Error('Unresolved decision')
    }
    if (saved && !isDeepStrictEqual(manifest, saved)) throw new Error('Run manifest mismatch')
    const report = previous ?? { manifest, attempts: [] }
    if (!resume) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, JSON.stringify(report), { flag: 'wx' })
    }
    const done = new Set(report.attempts.filter(a => ['completed', 'task-failure'].includes(a.status)).map(a => a.id))
    const pending = manifest.trials.filter(trial => !done.has(trial.id))
    onPlan?.(manifest, pending.length)
    if (!pending.length) return report
    if (live && (await probeV2(mcp)).some(result => result.failures.length)) {
      throw new Error('v2 preflight failed before inference')
    }
    for (const trial of pending) {
      const fixture = cases.find(f => f.id === trial.caseId)
      const agent = trial.condition === 'A' ? { tools: [] } : mcp
      const attempt = { ...trial, started: new Date().toISOString(), endpoint: mcp.endpoint, status: 'interrupted' }
      report.attempts.push(attempt)
      checkpoint(path, report)
      const adapter = live ? createOpenaiChat(model, process.env.OPENAI_API_KEY, { maxRetries: 0 })
        : adapterFor(fixture, trial.condition)
      const result = await runAgent({ prompt: fixture.prompt }, adapter, agent, settings)
      Object.assign(attempt, summarize(trial.condition, result, fixture.targets, validator))
      checkpoint(path, report)
      if (attempt.status === 'infrastructure') break
    }
    return report
  } finally {
    await mcp.close()
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: {
    decisions: { type: 'boolean' }, live: { type: 'boolean' }, case: { type: 'string' }, seed: { type: 'string' },
    resume: { type: 'string' },
  } })
  const path = values.resume ?? `.eval-results/v2/pairs-${crypto.randomUUID()}.json`
  const report = await runPairs({
    path, decisionSuite: values.decisions, resume: values.resume !== undefined, caseId: values.case, seed: values.seed, live: values.live,
    onPlan({ model }, pending) {
      const { maxRequests, maxOutputTokens } = budget(pending)
      console.log(`${model} • ${path} • ${pending} pending trials`)
      console.log(`Upper estimate: ${maxRequests} requests, ${maxOutputTokens} output tokens. Input usage unknown.`)
    },
  })
  for (const attempt of report.attempts) console.log(attempt.id, attempt.status, attempt.error ?? '')
  if (report.attempts.at(-1)?.status === 'infrastructure') process.exitCode = 1
}
