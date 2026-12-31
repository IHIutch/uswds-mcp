import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { components } from './components.mjs'
import { htmlExtensions } from './scripts/html-binding.mjs'

const accordion = components.accordion
const button = components.button
const schema = htmlExtensions(accordion)
const namespace = 'com.uswds-mcp.html'

test('the published Accordion binding validates without changing its data', () => {
  assert.deepEqual(schema.parse(accordion.$extensions), accordion.$extensions)
})

test('Button actions and navigation links share a surface with element-specific attributes', () => {
  const { surface } = button.$extensions[namespace].parts
  assert.equal(surface.selector, '.usa-button')
  assert.deepEqual(surface.elements, ['button', 'a'])
  assert.deepEqual(surface.attributes.type, { on: ['button'], required: true, values: ['button', 'submit', 'reset'] })
  assert.deepEqual(surface.attributes.href, { on: ['a'], required: true })
})

test('Button accepts direct label text and an optional icon', () => {
  const { parts, structure } = button.$extensions[namespace]
  assert.deepEqual(parts.label, { text: true })
  assert.equal(parts.icon.selector, '.usa-icon')
  assert.deepEqual(structure.surface.children, [
    { part: 'label', min: 0, max: 1 },
    { part: 'icon', min: 0, max: 1 },
  ])
})

test('Button maps the stock primary style and modifiers to the surface', () => {
  const content = new URL('./node_modules/@uswds/uswds/packages/usa-button/src/content/', import.meta.url)
  const modifier = (suffix = '') => JSON.parse(readFileSync(new URL('usa-button' + suffix + '.json', content), 'utf8')).modifier
  const { variant, isInverse, isBig } = button.$extensions[namespace].options
  assert.equal(modifier(), '')
  assert.equal(button.options.variant.default, undefined)
  for (const option of [variant, isInverse, isBig]) assert.equal(option.part, 'surface')
  for (const { value } of button.options.variant.values)
    assert.equal(variant.classes[value], modifier('~' + value))
  assert.equal(variant.classes.outline + ' ' + isInverse.class, modifier('~outline-inverse'))
  assert.equal(isBig.class, modifier('~big'))
})

for (const [description, edit, path, component = accordion] of [
  ['a missing anatomy binding', b => delete b.parts.heading, 'parts.heading'],
  ['an undeclared part', b => { b.parts.extra = b.parts.trigger }, 'parts'],
  ['a malformed selector', b => { b.parts.trigger.selector = 'button' }, 'parts.trigger.selector'],
  ['a misspelled constraint', b => { b.parts.trigger.element = 'button' }, 'parts.trigger'],
  ['an invalid attribute value list', b => { b.parts.trigger.attributes['aria-expanded'].values = [] }, 'parts.trigger.attributes.aria-expanded'],
  ['a missing reference scope', b => delete b.parts.trigger.attributes['aria-controls'].scope, 'parts.trigger.attributes.aria-controls'],
  ['a reference outside the item', b => { b.parts.trigger.attributes['aria-controls'].references = 'container.id' }, 'parts.trigger.attributes.aria-controls'],
  ['an optional panel ID', b => { b.parts.content.attributes.id.required = false }, 'parts.content.attributes.id'],
  ['a panel ID required on only some elements', b => {
    b.parts.content.elements = ['div', 'section']
    b.parts.content.attributes.id.on = ['section']
  }, 'parts.content.attributes.id'],
  ['a duplicate sibling', b => b.structure.container.repeat.push('heading'), 'structure.container'],
  ['an undeclared sibling', b => b.structure.container.repeat.push('absent'), 'structure.container'],
  ['an impossible range', b => { b.structure.heading.children[0].min = 2 }, 'structure.heading'],
  ['an unknown option owner', b => { b.options.isBordered.part = 'unknown' }, 'options.isBordered'],
  ['a missing option value', b => delete b.options.iconPosition.classes.end, 'options.iconPosition.classes.end'],
  ['a different implementation', b => { b.implementation = 'other' }, 'implementation'],
  ['an undeclared element condition', b => { b.parts.surface.attributes.href.on = ['span'] }, 'parts.surface.attributes.href.on.0', button],
  ['an unknown variant class', b => { b.options.variant.classes.ghost = 'usa-button--ghost' }, 'options.variant.classes', button],
  ['a class on direct text', b => { b.options.isBig.part = 'label' }, 'options.isBig.part', button],
  ['direct text with children', b => { b.parts.surface = { text: true } }, 'parts.surface', button],
]) {
  test('reject ' + description + ' with a binding path', () => {
    const input = structuredClone(component.$extensions)
    edit(input[namespace])
    const result = htmlExtensions(component).safeParse(input)
    assert.equal(result.success, false)
    assert.ok(result.error.issues.some(issue => issue.path.join('.').startsWith(namespace + '.' + path)), result.error.message)
  })
}

test('only the HTML namespace is permitted on Accordion', () => {
  assert.equal(schema.safeParse({}).success, false)
  assert.equal(schema.safeParse({ ...accordion.$extensions, 'com.example.extra': {} }).success, false)
})

test('the binding must agree with the component declaration', () => {
  for (const edit of [
    c => { c.anatomy.find(part => part.name === 'heading').contains = [] },
    c => { c.options.iconPosition.values.push({ value: 'center' }) },
    c => { c.implementations[0].package = 'other' },
  ]) {
    const changed = structuredClone(accordion)
    edit(changed)
    assert.equal(htmlExtensions(changed).safeParse(changed.$extensions).success, false)
  }
})

test('the declaration chooses part names, sibling order and cardinality', () => {
  const extensions = htmlExtensions({
    implementations: [{ platform: 'web', package: 'example' }],
    anatomy: [{ name: 'list', contains: ['term', 'definition'] }, { name: 'term' }, { name: 'definition' }],
  })
  const binding = {
    implementation: 'example',
    parts: { list: { selector: '.list' }, term: { selector: '.term' }, definition: { selector: '.definition' } },
    structure: { list: { repeat: ['definition', 'term'], min: 2 } },
    options: {},
  }
  assert.deepEqual(extensions.parse({ [namespace]: binding })[namespace], binding)
  binding.structure.list = { children: [{ part: 'term', min: 1, max: 3 }, { part: 'definition', min: 0 }] }
  assert.deepEqual(extensions.parse({ [namespace]: binding })[namespace], binding)
})
