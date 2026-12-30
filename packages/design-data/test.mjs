import assert from 'node:assert/strict'
import test from 'node:test'
import { validate } from './scripts/validate.mjs'
import component, { bindAccordion } from './accordion-with-contract.mjs'
import binding from './bindings/html/accordion.json' with { type: 'json' }
import accordion from './components/accordion.json' with { type: 'json' }
import pkg from './package.json' with { type: 'json' }
import { checkReferences } from './contract.mjs'
import { tokens, relationships } from './dataset.mjs'
import { resolveTokens, resolveSettings } from './resolve.mjs'

const extension = component.$extensions['com.uswds-mcp']
test('the plain Accordion stays portable and its HTML binding supplies v1 selectors', () => {
  assert.equal(accordion.$extensions, undefined)
  const changed = structuredClone(binding)
  changed.parts.trigger.selector = '.custom-trigger'
  assert.equal(bindAccordion(changed).parts.trigger.selector, '.custom-trigger')
  for (const [key, part] of Object.entries(extension.core.parts))
    assert.equal(extension.mappings.uswds.parts[key], part.selector)
})

test('reject HTML constraints that cannot be resolved or enforced', () => {
  for (const [edit, error] of [
    [b => { b.parts.extra = { selector: '.extra' } }, /anatomy/],
    [b => { b.structure.heading.children[0].max = 2 }, /structure/],
    [b => { b.parts.trigger.attributes['aria-controls'].references = 'heading.id' }, /item reference/],
    [b => { delete b.parts.content.attributes.id }, /item reference/],
    [b => { b.options.isBordered.part = 'missing' }, /Unknown HTML option or part/],
    [b => { delete b.options.iconPosition.classes.end }, /class mapping/],
  ]) {
    const changed = structuredClone(binding)
    edit(changed)
    assert.throws(() => bindAccordion(changed), error)
  }
})

test('extension shape and references', () => {
  validate(component)
  assert.equal(extension.version, pkg.devDependencies['@uswds/uswds'])
  assert.equal(extension.formatVersion, pkg.version)
})
test('the declaration only describes the official USWDS package', () => {
  const copy = structuredClone(component)
  copy.implementations.push({ ...copy.implementations[0], package: 'other' })
  assert.throws(() => validate(copy), /only the official USWDS package/)
  const mappings = structuredClone(component)
  mappings.$extensions['com.uswds-mcp'].mappings.other = extension.mappings.uswds
  assert.throws(() => validate(mappings), /mappings/)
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
  assert.deepEqual(resolveTokens([...tokens].reverse()).get(alias.uuid),
    { tokenPath: ['base-lightest', 'gray-5'], resolvedValue: '#f0f0f0' })
})

test('follow multi-hop aliases and reject cycles', () => {
  const other = { ...alias, name: { ...alias.name, colorRole: 'accent', legacyKey: 'accent' },
    uuid: crypto.randomUUID(), $ref: alias.uuid }
  assert.deepEqual(resolveTokens([other, ...tokens]).get(other.uuid).tokenPath,
    ['accent', 'base-lightest', 'gray-5'])
  assert.throws(() => resolveTokens([other, { ...alias, $ref: other.uuid }]), /Circular/)
})

test('reject ambiguous identities, dangling references and incompatible values', () => {
  assert.throws(() => resolveTokens([]), /Empty/)
  assert.throws(() => resolveTokens([alias]), /Unknown token reference/)
  assert.throws(() => resolveTokens([...tokens, alias]), /Duplicate UUID/)
  assert.throws(() => resolveTokens([...tokens, { ...alias, uuid: crypto.randomUUID() }]), /duplicate Sass key/)
  assert.throws(() => resolveTokens([{ ...alias, value: 'red' }]), /Unsupported token/)
  assert.throws(() => resolveTokens([{ ...primitive, name: { ...primitive.name, property: 'width' } }]), /Unsupported token/)
  assert.throws(() => resolveTokens([{ ...primitive, value: 'rgb(300, 4, 8)' }]), /Invalid RGB/)
})

test('the trigger and bordered content use the same default theme color', () => {
  const settings = resolveSettings(component, tokens, relationships)
  const color = resolveTokens(tokens).get(alias.uuid)
  assert.deepEqual(settings, new Map([
    ['$theme-accordion-button-background-color', color],
    ['$theme-accordion-border-color', color],
    ['$theme-accordion-background-color', { tokenPath: ['body-background', 'white'], resolvedValue: '#ffffff' }],
    ['$theme-accordion-border-width', { tokenPath: ['05'], resolvedValue: '0.25rem' }],
    ['$theme-accordion-font-family', { tokenPath: ['body', 'sans', 'source-sans-pro'], resolvedValue: 'Source Sans Pro Web' }],
  ]))
})

test('a relationship must match the declared component, part, attribute, conditions and alias', () => {
  const border = relationships.find(row => row.scope.attribute === 'border')
  const check = row => resolveSettings(component, tokens, [row])
  for (const patch of [{ component: 'button' }, { part: 'trigger' }, { part: 'missing' },
    { attribute: 'background' }, { property: 'width' }, { options: {} }, { options: { isBordered: false } },
    { options: { state: ['missing'] } }])
    assert.throws(() => check({ ...border, scope: { ...border.scope, ...patch } }), /Invalid relationship/)
  assert.throws(() => check({ ...border, $ref: primitive.uuid }), /Unexpected Sass default/)
  assert.throws(() => check({ ...border, $ref: crypto.randomUUID() }), /Invalid token target/)
  assert.throws(() => check({ ...border, uuid: alias.uuid }), /Duplicate UUID/)
  assert.throws(() => check(border), /Missing relationship/)
  const copy = structuredClone(component)
  copy.states[0].name = 'unknown'
  assert.throws(() => resolveSettings(copy, tokens, relationships), /State declarations/)
})

test('typed aliases, dimensions and inherited Sass defaults must agree', () => {
  const family = tokens.find(t => t.name.legacyKey === 'body')
  const spacing = tokens.find(t => t.name.property === 'spacing')
  assert.throws(() => resolveTokens([primitive, { ...family, $ref: primitive.uuid }]), /Incompatible alias/)
  assert.throws(() => resolveTokens([{ ...spacing, value: '4' }]), /Invalid spacing/)
  const copy = structuredClone(component)
  copy.$extensions['com.uswds-mcp'].settingBindings['$theme-accordion-icon-position'].default = 'left'
  assert.throws(() => resolveSettings(copy, tokens, relationships), /Invalid icon position/)
})

function rejectChange(name, change, error) {
  test(name, () => {
    const data = structuredClone(component)
    const extension = data.$extensions['com.uswds-mcp']
    const scenario = extension.scenarios.find(s => s.id === 'accordion.single-expansion')
    change(scenario, extension)
    assert.throws(() => validate(data), error)
  })
}

rejectChange('duplicate ID', (s) => {
  s.id = 'accordion.enter'
}, /Duplicate ID/)
rejectChange('unknown source', (s) => {
  s.source = 'missing'
}, /unknown source/)
rejectChange('unknown target', (s) => {
  s.steps[0].target = 'missing'
}, /unknown item/)
rejectChange('invalid open set', (s) => {
  s.steps[0].expectOpen = ['a', 'b']
}, /only one open/)
rejectChange('duplicate open item', (s) => {
  s.given.open = ['a', 'a']
}, /Duplicate items/)
rejectChange('unknown action', (s) => {
  s.steps[0].action = 'swipe'
}, /action Instance does not match/)
rejectChange('missing expectation', (s) => {
  delete s.steps[0].expectOpen
}, /expectOpen/)
rejectChange('empty interaction', (s) => {
  s.steps = []
}, /at least one action/)

rejectChange('the default case must omit the multiple option', (s) => {
  s.given.allowMultiple = false
}, /mislabeled accordion.single-expansion/)

rejectChange('the panel border must stay conditional', (_, { settingBindings }) => {
  delete settingBindings['$theme-accordion-border-color'].when
}, /Invalid relationship options/)

test('Accordion relationships reference plain declaration names before v1 translation', () => {
  for (const { scope } of relationships) {
    assert.ok(accordion.anatomy.some(p => p.name === scope.part))
    for (const key of Object.keys(scope.options ?? {})) assert.ok(Object.hasOwn(accordion.options, key))
  }
  assert.deepEqual(Object.keys(component.options), ['allowMultiple', 'bordered', 'iconPosition'])
  assert.equal(component.anatomy.find(p => p.name === 'content').required, true)
})
