import assert from 'node:assert/strict'
import test from 'node:test'
import { components } from './components.mjs'
import { accordionExtensions } from './scripts/html-binding.mjs'

const accordion = components.accordion
const schema = accordionExtensions(accordion)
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
  ['a reference to the wrong part', b => { b.parts.trigger.attributes['aria-controls'].references = 'heading.id' }, 'parts.trigger.attributes.aria-controls'],
  ['an optional panel ID', b => { b.parts.content.attributes.id.required = false }, 'parts.content.attributes.id'],
  ['reversed siblings', b => b.structure.container.repeat.reverse(), 'structure.container.repeat'],
  ['two triggers per heading', b => { b.structure.heading.children[0].max = 2 }, 'structure.heading.children'],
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
    assert.equal(accordionExtensions(changed).safeParse(changed.$extensions).success, false)
  }
})
