import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { components, lookup, version } from '../src/components/index.ts'
import { feedbackSchema } from '../src/feedback.ts'
import { validateComponent } from '../src/validate.ts'

const read = name => readFileSync('docs/' + name + '.md', 'utf8')
const coverage = read('coverage')
assert.ok(coverage.includes('USWDS ' + version))
const rows = [...coverage.matchAll(/^\| `([\w-]+)` \| (\d+) \|/gm)]
assert.deepEqual(rows.map(row => row[1]).sort(), components.map(c => c.id).sort())
for (const [, id, count] of rows) assert.equal(lookup(id).choices.length, Number(count), id)

const tools = read('tools')
const examples = [...tools.matchAll(/^## (\w+)\n\n```json\n([\s\S]*?)\n```/gm)]
assert.equal(examples.length, 7)
const feedback = feedbackSchema(examples.map(([, name]) => name).filter(name => name !== 'send_feedback'))
for (const [, name, json] of examples) {
  const { component, exampleId, html, scope } = JSON.parse(json)
  if (name === 'list_components') continue
  if (name === 'send_feedback') {
    feedback.parse(JSON.parse(json))
    continue
  }
  const entry = lookup(component)
  assert.ok(entry, name)
  if (exampleId) assert.ok(entry.choices.some(e => e.id === exampleId))
  if (html) {
    const result = validateComponent(entry.spec, html, scope)
    assert.ok(tools.includes(result.findings[0].rule))
  }
}
console.log('Verified component coverage and tool examples.')
