import { createHash } from 'node:crypto'
import { decisions } from './rubrics-v2.mjs'

export const dataset = 'uswds-mcp-v2-decisions-v1'

export function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export function rubric(task) {
  const { facts, forbidden, limit, unresolved, rubricRevision, promptRevision } = task
  return {
    promptRevision, rubricRevision, forbidden, limit, unresolved, premise: task.premise ?? null,
    facts: Object.fromEntries(Object.entries(facts).map(([key, { required, equivalent, reference }]) =>
      [key, { required, equivalent, reference }])),
  }
}

export function revision(task) {
  return digest([rubric(task), task.materialError?.source ?? null,
    Object.values(task.facts).map(f => Object.entries(f.fields))])
}

export const decisionFixtures = decisions.map(task => ({
  id: task.id, prompt: task.prompt, targets: [task.component], rubricRevision: revision(task),
  calls: [['get_component', { component: task.component }, 'retrieved']],
  response: Object.values(task.facts).map(f => f.required).join('. '),
}))
