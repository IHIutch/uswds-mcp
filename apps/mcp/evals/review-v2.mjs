import { randomInt, randomUUID } from 'node:crypto'
import { decisions, gradeDecision } from './decisions-v2.mjs'
import { dataset, digest, revision, rubric } from './fixtures-v2.mjs'
import { summarize } from './scorecard-v2.mjs'

function tasksFor({ manifest }) {
  if (manifest.dataset !== dataset) throw new Error('Expected a v2 decisions run')
  const tasks = new Map()
  for (const q of manifest.questions) {
    const task = decisions.find(d => d.id === q.id)
    if (!task || task.prompt !== q.prompt || revision(task) !== q.rubricRevision ||
        digest([manifest.settings.systemPrompts, task.prompt]) !== q.promptRevision ||
        q.targets.length !== 1 || q.targets[0] !== task.component) throw new Error('Missing or stale fixture ' + q.id)
    tasks.set(q.id, task)
  }
  return tasks
}

function attemptsFor({ manifest, attempts }) {
  const latest = new Map()
  for (const a of attempts) {
    const trial = manifest.trials.find(t => t.id === a.id)
    if (!trial || trial.condition !== a.condition || trial.caseId !== a.caseId || trial.pairId !== a.pairId)
      throw new Error('Trial mismatch ' + a.id)
    latest.set(a.id, a)
  }
  return latest
}

export function prepare(run) {
  const tasks = tasksFor(run)
  const packet = []
  const key = { runId: digest(run), answers: {} }
  for (const a of attemptsFor(run).values()) {
    if (a.status !== 'completed' || typeof a.answer !== 'string') continue
    const task = tasks.get(a.caseId)
    const id = randomUUID()
    key.answers[a.id] = { id, original: gradeDecision(task, a.answer) }
    packet.push({ id, task: task.prompt, rubric: rubric(task), answer: a.answer })
  }
  for (let i = packet.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[packet[i], packet[j]] = [packet[j], packet[i]]
  }
  return { packet, key }
}

function humanGrade(task, grade) {
  const { claims, errors, accessibility } = grade
  const keys = Object.keys(task.facts)
  if (Object.keys(claims).length !== keys.length || !Array.isArray(errors) ||
      errors.some(e => !e.trim()) || typeof accessibility !== 'boolean') throw new Error('Invalid grade')
  const statuses = keys.map(k => {
    const claim = claims[k]
    if (!['present', 'missing', 'contradicted'].includes(claim?.status) || !claim.reason?.trim())
      throw new Error('Missing claim or reason: ' + k)
    return claim.status
  })
  const material = errors.length > 0 || statuses.includes('contradicted')
  return {
    statuses, material, accessibility, falseClaims: [...errors].sort(),
    decision: material || accessibility || statuses.includes('missing') ? 'fail' : 'pass',
    premiseHandled: task.premise ? claims[task.premise].status === 'present' : null,
  }
}

function resolve(task, score, review) {
  if (!review) return {
    decision: score.decision, material: score.errors.length > 0, accessibility: null,
    premiseHandled: task.premise ? !score.missing.includes(task.premise) : null,
  }
  const grades = review.reviews.map(g => humanGrade(task, g))
  if (!grades.length) throw new Error('Missing review')
  const disagreement = new Set(grades.map(g => JSON.stringify(g))).size > 1
  if (!review.adjudication) return disagreement ? { reason: 'disputed', disagreement } : grades[0]
  if (!review.adjudication.rationale?.trim()) throw new Error('Missing adjudication rationale')
  return { ...humanGrade(task, review.adjudication), disagreement }
}

export function compare(run, key, grades = {}, series = {}) {
  if (key.runId !== digest(run)) throw new Error('Run changed since grading')
  const tasks = tasksFor(run)
  const latest = attemptsFor(run)
  const { manifest } = run
  const warnings = []
  const ids = new Set(Object.values(key.answers).map(a => a.id))
  if (Object.keys(grades).some(id => !ids.has(id))) throw new Error('Unknown review ID')
  const trials = manifest.trials.map(trial => {
    const a = latest.get(trial.id)
    const task = tasks.get(trial.caseId)
    const row = { ...trial, status: a?.status, attempt: a, scoreVersion: 1 }
    if (!a || !['completed', 'task-failure'].includes(a.status))
      return { ...row, reason: a?.status ?? 'not started' }
    const preflight = manifest.preflight?.find(p => p.id === task.id)
    if (!preflight) warnings.push(trial.id + ': missing preflight')
    const excluded = task.unresolved.length || preflight?.eligible === false
    const score = gradeDecision(task, a.status === 'task-failure' ? '' : a.answer ?? '', a.calls ?? [])
    const lost = a.calls?.some(c => c.outcome === 'retrieved' && !c.declaration &&
      c.name === 'get_component' && c.input?.component === task.component)
    if (!a.calls || lost) {
      warnings.push(trial.id + ': missing historical evidence')
      if (!score.retrieved) {
        score.retrieved = lost || (a.selection?.retrieved ?? null)
        score.selected = a.calls ? score.selected : a.selection?.eventualSelected ?? null
        score.unknown = score.unsupported
        score.unsupported = []
      }
    }
    const graded = { ...row, score }
    if (a.status === 'task-failure') graded.decision = 'fail'
    else if (typeof a.answer !== 'string') graded.reason = 'missing answer'
    else {
      const { id: answerId, original } = key.answers[a.id]
      const review = grades[answerId]
      Object.assign(graded, { answerId, original, review }, resolve(task, score, review))
      if (graded.decision === 'review') graded.reason = 'needs review'
    }
    if (excluded) graded.reason = 'unresolved reference'
    return graded
  })
  return { runId: key.runId, manifest, trials, warnings, series, ...summarize(manifest.questions, trials) }
}
