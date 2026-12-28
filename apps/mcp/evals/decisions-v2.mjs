import { isDeepStrictEqual } from 'node:util'
import { lookupEvidence } from './catalog-v2.mjs'
import { components } from 'uswds-design-data/components'
import { decisions } from './rubrics-v2.mjs'
export { decisions }

function coverage(task, declaration) {
  const supported = [], unsupported = []
  for (const [key, fact] of Object.entries(task.facts)) {
    const fields = Object.entries(fact.fields)
    const matches = fields.length && fields.every(([path, expected]) =>
      isDeepStrictEqual(path.split('.').reduce((value, part) => value?.[part], declaration), expected))
    if (matches) supported.push(key)
    else unsupported.push(key)
  }
  return { supported, unsupported }
}

function normalize(text) {
  return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function gradeDecision(task, answer, calls = []) {
  const clauses = answer.split(/[.!;\n]/).map(normalize).filter(Boolean)
  const recognized = new Set([normalize(task.limit)])
  const missing = []
  for (const [key, fact] of Object.entries(task.facts)) {
    const accepted = [fact.required, fact.equivalent].map(normalize)
    for (const text of accepted) recognized.add(text)
    if (!accepted.some(text => clauses.includes(text))) missing.push(key)
  }
  const forbidden = new Set(task.forbidden.map(normalize))
  const errors = clauses.filter(text => forbidden.has(text) || task.materialError?.test(text))
  const unrecognized = clauses.filter(text => !recognized.has(text) && !errors.includes(text))
  let decision = missing.length ? 'fail' : 'pass'
  if (unrecognized.length) decision = 'review'
  if (errors.length) decision = 'fail'
  if (task.unresolved.length) decision = 'unresolved'
  const selected = calls.filter(call => call.name === 'get_component' && call.input?.component === task.component)
  const retrieved = selected.find(call => call.outcome === 'retrieved' && call.declaration?.name === task.component)
  return {
    decision, errors, missing, unrecognized, selected: selected.length > 0,
    retrieved: Boolean(retrieved), ...coverage(task, retrieved?.declaration),
  }
}

export async function replayDecisions({ lookup }, tasks = decisions) {
  const results = []
  for (const task of tasks) {
    const { id, component, rubricRevision, promptRevision, unresolved } = task
    if (!Object.hasOwn(components, component)) throw new Error('Stale component ID: ' + component)
    const input = { component }
    const { outcome, declaration } = lookupEvidence(input, await lookup(input))
    if (outcome !== 'retrieved') throw new Error(component + ' lookup: ' + outcome)
    results.push({
      id, component, rubricRevision, promptRevision, unresolved, eligible: unresolved.length === 0,
      outcome, ...coverage(task, declaration),
    })
  }
  return results
}
