import assert from 'node:assert/strict'
import test from 'node:test'
import { Validator } from '@cfworker/json-schema'
import schema from 'uswds-design-data/accordion.schema.json' with { type: 'json' }
import declaration from 'uswds-design-data/accordion-with-contract'
import plain from 'uswds-design-data/accordion.json' with { type: 'json' }
import data from '../docs/public/design-data/accordion.json' with { type: 'json' }
import { accordionSettings } from '../scripts/write-accordion.mjs'
import { validateComponent } from '../src/validate.ts'

const { core, guidance, activation } = data.$extensions['com.uswds-mcp']

test('the package contract and the two Accordion downloads have distinct identities', () => {
  assert.equal(new Set([plain.$id, declaration.$id, data.$id]).size, 3)
  assert.equal(new URL(declaration.$id).protocol, 'pkg:')
  assert.equal(plain.$id, 'https://uswds-mcp.com/design-data/components/accordion.json')
  assert.equal(data.$id, 'https://uswds-mcp.com/design-data/accordion.json')
})

test('accordion anatomy, slots and states resolve to Core bindings', () => {
  const parts = data.anatomy.map(part => part.name)
  assert.deepEqual(parts.sort(), Object.keys(core.parts).sort())
  for (const part of data.anatomy) {
    assert.equal(core.parts[part.name].required, part.required)
    for (const child of part.contains ?? []) assert.equal(core.parts[child].parent, part.name)
  }
  for (const slot of data.slots) assert.ok(parts.includes(slot.part))
  assert.deepEqual(data.states.map(state => state.name).sort(), Object.keys(core.stateBindings).sort())
  assert.ok(activation.some(step => step.allowMultiple))
  assert.ok(activation.some(step => !step.allowMultiple))
})

test('accordion options connect to markup and Sass settings', () => {
  const variants = Object.values(core.variants)
  for (const [name, option] of Object.entries(data.options)) {
    const values = variants.filter(v => v.option === name).map(v => v.value)
    const expected = option.type === 'boolean' ? [!option.default] : option.values.map(item => item.value)
    assert.deepEqual(values.sort(), expected.sort(), name)
  }
  for (const variant of variants) {
    assert.ok(data.options[variant.option])
    const part = core.parts[variant.part]
    if (variant.attribute) assert.equal(part.attributes[variant.attribute].type, 'presence')
    assert.ok(core.examples.some(example => example.html.includes(variant.class ?? variant.attribute)))
  }
  for (const setting of core.settings) {
    assert.ok(core.parts[setting.part], setting.name)
    assert.ok(setting.type, setting.name)
    if (setting.option) {
      assert.deepEqual(setting.values, data.options[setting.option].values.map(item => item.value))
      assert.ok(setting.values.includes(setting.default))
    }
    for (const [key, value] of Object.entries(setting.when ?? {})) {
      assert.ok(variants.some(v => v.option === key && v.value === value))
    }
  }
})

test('standalone JSON supports static checks without the MCP server', () => {
  const spec = { ...core, name: data.name, guidance }
  for (const example of core.examples) {
    assert.equal(validateComponent(spec, example.html, 'document').valid, true, example.id)
    const broken = example.html.replace('aria-controls=', 'missing=')
    const { findings } = validateComponent(spec, broken, 'document')
    assert.ok(findings.some(f => f.rule === 'accordion.parts.trigger.attributes.aria-controls.required'))
  }
})

test('the published reference retains the shared scenarios and adds Core defaults and examples', () => {
  const published = data.$extensions['com.uswds-mcp']
  const shared = declaration.$extensions['com.uswds-mcp']
  assert.equal(shared.core.review, undefined)
  assert.ok(published.core.review.some(step => step.includes('get_component')))
  const result = new Validator(schema, '7', false).validate(published)
  assert.deepEqual(result.errors, [])
  for (const key of ['scenarios', 'checks', 'mappings', 'evidence']) assert.deepEqual(published[key], shared[key])
  assert.deepEqual(published.version, shared.version)
  assert.deepEqual(new Set(shared.checks.filter(c => c.verification === 'browser').map(c => c.id)),
    new Set(['accordion.association', 'accordion.expanded']))
  assert.ok(activation.some(({ allowMultiple, before, after }) => allowMultiple && before.length === 2 && after.length === 1))
  assert.ok(activation.some(({ allowMultiple, before, after }) => !allowMultiple && before.length === 1 && !after.length))
})

test('generation rejects an Accordion theme alias that disagrees with Sass', () => {
  const settings = structuredClone(core.settings)
  settings.find(row => row.name === '$theme-accordion-border-color').default = 'base-dark'
  assert.throws(() => accordionSettings(settings), /disagrees with installed Sass/)
})
