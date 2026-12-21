import assert from 'node:assert/strict'
import test from 'node:test'
import { Validator } from '@cfworker/json-schema'
import component from './components/accordion.json' with { type: 'json' }
import schema from './accordion.schema.json' with { type: 'json' }
import pkg from './package.json' with { type: 'json' }
import { checkReferences } from './contract.mjs'
import { tokens, relationships } from './dataset.mjs'
import { resolveColors, resolveSettings } from './colors.mjs'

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


const primitive = tokens.find(t => t.name.legacyKey === 'gray-5')
const alias = tokens.find(t => t.name.legacyKey === 'base-lightest')
test('resolve the theme by UUID independently of file order', () => {
  assert.deepEqual(resolveColors([...tokens].reverse()).get(alias.uuid),
    { tokenPath: ['base-lightest', 'gray-5'], resolvedValue: '#f0f0f0' })
})

test('follow multi-hop aliases and reject cycles', () => {
  const other = { ...alias, name: { ...alias.name, colorRole: 'accent', legacyKey: 'accent' },
    uuid: crypto.randomUUID(), $ref: alias.uuid }
  assert.deepEqual(resolveColors([other, ...tokens]).get(other.uuid).tokenPath,
    ['accent', 'base-lightest', 'gray-5'])
  assert.throws(() => resolveColors([other, { ...alias, $ref: other.uuid }]), /Circular/)
})

test('reject ambiguous identities, dangling references and incompatible values', () => {
  assert.throws(() => resolveColors([]), /Empty/)
  assert.throws(() => resolveColors([alias]), /Unknown color reference/)
  assert.throws(() => resolveColors([...tokens, alias]), /Duplicate UUID/)
  assert.throws(() => resolveColors([...tokens, { ...alias, uuid: crypto.randomUUID() }]), /duplicate Sass key/)
  assert.throws(() => resolveColors([{ ...alias, value: 'red' }]), /Unsupported color/)
  assert.throws(() => resolveColors([{ ...primitive, name: { ...primitive.name, property: 'width' } }]), /Unsupported color/)
  assert.throws(() => resolveColors([{ ...primitive, value: 'rgb(300, 4, 8)' }]), /Invalid RGB/)
})

test('the trigger and bordered content use the same default theme color', () => {
  const settings = resolveSettings(component, tokens, relationships)
  const color = resolveColors(tokens).get(alias.uuid)
  assert.deepEqual(settings, new Map([
    ['$theme-accordion-button-background-color', color],
    ['$theme-accordion-border-color', color],
  ]))
})

test('a relationship must match the declared component, part, attribute, conditions and alias', () => {
  const border = relationships.find(row => row.scope.attribute === 'border')
  const check = row => resolveSettings(component, tokens, [row])
  for (const patch of [{ component: 'button' }, { part: 'trigger' }, { part: 'missing' },
    { attribute: 'background' }, { property: 'width' }, { options: {} }, { options: { bordered: false } },
    { options: { state: ['missing'] } }])
    assert.throws(() => check({ ...border, scope: { ...border.scope, ...patch } }), /Invalid relationship/)
  assert.throws(() => check({ ...border, $ref: primitive.uuid }), /theme alias/)
  assert.throws(() => check({ ...border, $ref: crypto.randomUUID() }), /theme alias/)
  assert.throws(() => check({ ...border, uuid: alias.uuid }), /Duplicate UUID/)
  assert.throws(() => check(border), /Missing relationship/)
  const copy = structuredClone(component)
  copy.states[0].name = 'unknown'
  assert.throws(() => resolveSettings(copy, tokens, relationships), /State declarations/)
})
