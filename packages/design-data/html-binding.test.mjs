import assert from 'node:assert/strict'
import test from 'node:test'
import { components } from './components.mjs'
import { htmlExtensions } from './scripts/html-binding.mjs'

const accordion = components.accordion
const schema = htmlExtensions(accordion)
const namespace = 'com.uswds-mcp.html'

test('the published Accordion binding validates without changing its data', () => {
  assert.deepEqual(schema.parse(accordion.$extensions), accordion.$extensions)
})

for (const [description, edit, path] of [
  ['a missing anatomy binding', b => delete b.parts.heading, 'parts.heading'],
  ['an undeclared part', b => { b.parts.extra = b.parts.trigger }, 'parts'],
  ['a malformed selector', b => { b.parts.trigger.selector = 'button' }, 'parts.trigger.selector'],
  ['a misspelled constraint', b => { b.parts.trigger.element = 'button' }, 'parts.trigger'],
  ['an invalid attribute value list', b => { b.parts.trigger.attributes['aria-expanded'].values = [] }, 'parts.trigger.attributes.aria-expanded'],
  ['a missing reference scope', b => delete b.parts.trigger.attributes['aria-controls'].scope, 'parts.trigger.attributes.aria-controls'],
  ['a reference outside the item', b => { b.parts.trigger.attributes['aria-controls'].references = 'container.id' }, 'parts.trigger.attributes.aria-controls'],
  ['an optional panel ID', b => { b.parts.content.attributes.id.required = false }, 'parts.content.attributes.id'],
  ['a duplicate sibling', b => b.structure.container.repeat.push('heading'), 'structure.container'],
  ['an undeclared sibling', b => b.structure.container.repeat.push('absent'), 'structure.container'],
  ['an impossible range', b => { b.structure.heading.children[0].min = 2 }, 'structure.heading'],
  ['an unknown option owner', b => { b.options.isBordered.part = 'unknown' }, 'options.isBordered'],
  ['a missing option value', b => delete b.options.iconPosition.classes.end, 'options.iconPosition.classes.end'],
  ['a different implementation', b => { b.implementation = 'other' }, 'implementation'],
]) {
  test('reject ' + description + ' with a binding path', () => {
    const input = structuredClone(accordion.$extensions)
    edit(input[namespace])
    const result = schema.safeParse(input)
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
