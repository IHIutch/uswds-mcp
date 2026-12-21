import assert from 'node:assert/strict'
import test from 'node:test'
import { Validator } from '@cfworker/json-schema'
import component from './components/accordion.json' with { type: 'json' }
import schema from './accordion.schema.json' with { type: 'json' }
import pkg from './package.json' with { type: 'json' }
import { checkReferences } from './contract.mjs'

const validator = new Validator(schema, '7', false)
const extension = component.$extensions['com.uswds-mcp']
test('extension shape and references', () => {
  const result = validator.validate(extension)
  assert.deepEqual(result.errors, [])
  assert.equal(extension.formatVersion, pkg.version)
  checkReferences(component)
})
test('browser check IDs require consumer assertions', () => {
  assert.deepEqual(extension.checks.filter(c => c.verification === 'browser').map(c => c.id).sort(),
    ['accordion.association', 'accordion.expanded'])
})
test('Space cannot be covered by pressing Enter', () => {
  const copy = structuredClone(component)
  const space = copy.$extensions['com.uswds-mcp'].scenarios.find(s => s.id === 'accordion.space')
  space.steps[0].action = 'Enter'
  assert.throws(() => checkReferences(copy), /mislabeled accordion.space/)
})
test('invalid Core references cannot be published', () => {
  const copy = structuredClone(component)
  copy.$extensions['com.uswds-mcp'].core.parts.trigger.parent = 'root'
  assert.throws(() => checkReferences(copy), /Invalid child/)
})

test('a new browser expectation needs an assertion', () => {
  const copy = structuredClone(component)
  const { checks } = copy.$extensions['com.uswds-mcp']
  checks.push({ ...checks[0], id: 'accordion.unimplemented' })
  assert.throws(() => checkReferences(copy), /No browser assertion/)
})
