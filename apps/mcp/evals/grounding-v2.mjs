import { mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { createOpenaiChat } from '@tanstack/ai-openai'
import { decisions, gradeDecision, replayDecisions } from './decisions-v2.mjs'
import { connect, runAgent } from './runner.mjs'
import { scripted } from './v2.mjs'

const systemPrompts = [
  'Use get_component as your only factual source. Preserve exceptions. Give one claim per line followed by all supporting declaration fields in square brackets, comma separated, using dot paths with zero-based array indices. If evidence is absent, state exactly what cannot be established on a separate line beginning "Limit:". Do not guess.',
]
const reviewedLimits = new Map([
  ['time-picker', {
    text: 'Limit: The declaration does not establish the count and last time for either maximum.',
    keys: ['day', 'minute'],
  }],
])

function evidenceFields(fields) {
  const present = {}, absent = []
  for (const [path, value] of Object.entries(fields)) {
    if (value === undefined) absent.push(path)
    else present[path] = value
  }
  return { fields: present, absent }
}

function checkClaim(task, line, supported) {
  const [, text, fields] = /^(.*?)(?:\s*\[([^\]]*)\]\.?)?$/.exec(line)
  const cited = fields?.split(',').map(path => path.trim()).filter(Boolean) ?? []
  const { missing, errors, unrecognized } = gradeDecision(task, text)
  const keys = Object.keys(task.facts).filter(key => !missing.includes(key))
  if (errors.length) return { text, cited, status: 'fail' }
  if (unrecognized.length || keys.length !== 1 || text.split(/[.!;]/).filter(part => part.trim()).length !== 1) return { text, cited, status: 'review' }
  const [key] = keys
  const expected = Object.keys(evidenceFields(task.facts[key].fields).fields)
  const matches = supported.includes(key) && expected.every(path => cited.includes(path))
    && cited.every(path => expected.includes(path))
  return { text, cited, key, status: matches ? 'pass' : 'fail' }
}

export function gradeGrounding(task, answer, calls) {
  const callIndex = calls.findIndex(call => gradeDecision(task, '', [call]).retrieved)
  const lines = answer.split(/[\r\n\u2028\u2029]+/).map(line => line.trim()).filter(Boolean)
  const limits = lines.filter(line => line.startsWith('Limit:'))
  const claims = lines.filter(line => !line.startsWith('Limit:'))
  const { supported, unsupported, retrieved } = gradeDecision(task, '', calls)
  const checks = claims.map(line => checkClaim(task, line, supported))
  const { decision, missing, errors } = gradeDecision(task, checks.map(c => c.text).join('\n'))
  for (const limit of limits) errors.push(...gradeDecision(task, limit.slice(6)).errors)
  const overlooked = supported.filter(key => missing.includes(key))
  const limit = reviewedLimits.get(task.component)
  const justified = limit && limits.length === 1 && limits[0] === limit.text
    && unsupported.length === limit.keys.length
    && limit.keys.every(key => unsupported.includes(key) && missing.includes(key))
  const abstention = !limits.length ? 'none' : justified ? 'justified' : 'review'
  const citations = !retrieved || !checks.length || checks.some(c => c.status === 'fail') ? 'fail'
    : checks.some(c => c.status === 'review') ? 'review' : 'pass'
  const grounding = citations === 'fail' || errors.length ? 'fail'
    : citations === 'review' || abstention === 'review' || decision === 'review' ? 'review'
    : overlooked.length || (unsupported.length && !justified) ? 'fail' : 'pass'
  return {
    retrieved, callIndex, supported, unsupported, sufficient: !unsupported.length, overlooked,
    correctness: errors.length ? 'fail' : abstention === 'review' ? 'review' : decision,
    missing, errors, abstention, limits, citations, checks, grounding,
  }
}

function example(task) {
  const lines = Object.values(task.facts).flatMap(({ equivalent, fields }) => {
    const paths = Object.keys(evidenceFields(fields).fields)
    return paths.length ? [equivalent + ' [' + paths.join(', ') + ']'] : []
  })
  const limit = reviewedLimits.get(task.component)
  if (limit) lines.push(limit.text)
  return scripted({ calls: [['get_component', { component: task.component }]], response: lines.join('\n') })
}

export async function runGrounding({ live = false } = {}) {
  const model = live ? process.env.EVAL_MODEL : 'scripted'
  if (live && (!/-\d{4}-\d{2}-\d{2}$/.test(model) || !process.env.OPENAI_API_KEY)) {
    throw new Error('Live diagnostics require a dated EVAL_MODEL snapshot and OPENAI_API_KEY')
  }
  const mcp = await connect(undefined, 'v2')
  try {
    const preflight = await replayDecisions(mcp)
    const results = []
    for (const task of decisions) {
      const { id, component, prompt } = task
      const facts = Object.fromEntries(Object.entries(task.facts).map(([key, fact]) =>
        [key, { ...fact, ...evidenceFields(fact.fields) }]))
      const adapter = live ? createOpenaiChat(model, process.env.OPENAI_API_KEY, { maxRetries: 0 }) : example(task)
      const result = await runAgent({ prompt }, adapter, mcp, {
        systemPrompts, turns: 4, maxCalls: 4, timeoutMs: 90_000,
        modelOptions: { store: false, max_output_tokens: 1500, reasoning: { effort: 'low' } },
      })
      const grade = gradeGrounding(task, result.answer, result.calls)
      if (result.error || result.finishReason !== 'stop') grade.grounding = 'incomplete'
      results.push({ id, component, prompt, facts, preflight: preflight.find(row => row.id === id), ...result, grade })
    }
    return {
      version: 1, dataset: 'uswds-mcp-v2-grounding', condition: 'source-only',
      model, systemPrompts, endpoint: mcp.endpoint, results,
    }
  } finally {
    await mcp.close()
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { live: { type: 'boolean' } } })
  const report = await runGrounding(values)
  const directory = '.eval-results/v2/grounding'
  mkdirSync(directory, { recursive: true })
  const path = directory + '/' + crypto.randomUUID() + '.json'
  writeFileSync(path, JSON.stringify(report, null, 2) + '\n')
  console.log(report.model, path)
  for (const { id, grade } of report.results) {
    console.log(id, grade.grounding, 'unsupported', grade.unsupported, 'overlooked', grade.overlooked)
    if (grade.grounding === 'incomplete') process.exitCode = 1
  }
}
