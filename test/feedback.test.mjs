import assert from 'node:assert/strict'
import test from 'node:test'
import { feedbackRecorder, feedbackSchema } from '../src/feedback.ts'
import { components, version } from '../src/components/index.ts'

test('feedback has a closed vocabulary, minimal event and a bounded reporting rate', () => {
  const schema = feedbackSchema(['validate_component'])
  const input = { kind: 'broken', topic: 'false_positive', component: 'accordion', toolName: 'validate_component', impact: 'worked_around', approved: true }
  for (const { id } of components) assert.ok(schema.safeParse({ ...input, component: id }).success)
  for (const key of ['summary', 'sessionId', 'task', 'details', 'url', 'prompt', 'html']) {
    assert.equal(schema.safeParse({ ...input, [key]: 'private' }).success, false)
  }
  const events = []
  const record = feedbackRecorder(event => events.push(event))
  assert.equal(record({ ...input, html: 'private' }, 0), true)
  assert.deepEqual(events[0], { event: 'uswds_feedback', uswdsVersion: version, kind: input.kind, topic: input.topic,
    component: input.component, toolName: input.toolName, impact: input.impact })
  for (let i = 1; i < 60; i++) assert.equal(record(input, i), true)
  assert.equal(record(input, 59999), false)
  assert.equal(events.length, 60)
  assert.equal(record({ kind: 'idea', topic: 'setup', approved: true }, 60000), true)
  assert.deepEqual(events.at(-1), {
    event: 'uswds_feedback', uswdsVersion: version, kind: 'idea', topic: 'setup',
    component: 'unspecified', toolName: 'unspecified', impact: 'unspecified',
  })
})
