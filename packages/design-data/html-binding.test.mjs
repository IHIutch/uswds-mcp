import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { components } from './components.mjs'
import { htmlExtensions } from './scripts/html-binding.mjs'

const { accordion, card } = components
const schema = htmlExtensions(accordion)
const namespace = 'com.uswds-mcp.html'

test('the published Accordion binding validates without changing its data', () => {
  assert.deepEqual(schema.parse(accordion.$extensions), accordion.$extensions)
})

function rejectBinding(component, edit, path) {
  const input = structuredClone(component.$extensions)
  edit(input[namespace])
  const result = htmlExtensions(component).safeParse(input)
  assert.equal(result.success, false)
  assert.ok(result.error.issues.some(issue => issue.path.join('.').startsWith(namespace + '.' + path)), result.error.message)
}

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
    rejectBinding(accordion, edit, path)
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

test('Card binds optional sections under the inner container in source order', () => {
  const binding = htmlExtensions(card).parse(card.$extensions)[namespace]
  const { root, parts, structure } = binding
  assert.equal(binding.implementation, '@uswds/uswds')
  assert.equal(root, 'container')
  assert.equal(parts[root].selector, '.usa-card')
  assert.equal(structure[root].wrapper, '.usa-card__container')
  assert.deepEqual(card.anatomy.find(part => part.name === root).contains, ['header', 'media', 'body', 'footer'])
  for (const name of ['header', 'heading', 'media', 'body', 'footer'])
    assert.equal(parts[name].selector, '.usa-card__' + name)
  assert.deepEqual(structure[root].children, [
    { part: 'header', min: 0, max: 1 },
    { part: 'media', min: 0, max: 1 },
    { part: 'body', min: 0 },
    { part: 'footer', min: 0, max: 1 },
  ])
  assert.deepEqual(structure.header.children, [{ part: 'heading', min: 1, max: 1 }])
  assert.deepEqual(parts.heading.elements, ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
  assert.deepEqual(structure.media.children, [{ part: 'thumbnail', min: 1, max: 1 }])
  assert.equal(parts.thumbnail.selector, '.usa-card__img')
  for (const part of card.anatomy)
    assert.equal(part.required, part.name === 'container', part.name)
})

// USWDS 3.14.0 usa-card.twig puts the overrides on the li and media_classes on its nested media.
test('the default, flag and media examples distinguish Card modifiers from media treatments', () => {
  const { root, options } = card.$extensions[namespace]
  function fixture(variant) {
    const file = 'node_modules/@uswds/uswds/packages/usa-card/src/content/usa-card' + variant + '.json'
    return JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
  }
  const standard = fixture('')
  const flag = fixture('~flag')
  const media = fixture('~media')
  assert.equal(card.options.isFlag.default, standard.modifier === options.isFlag.class)
  assert.equal(card.options.isHeaderFirst.default, standard.cards[0].header_first)
  assert.equal(card.options.isMediaRight.default, standard.cards[0].flag_direction === 'right')
  assert.deepEqual(options.isFlag, { part: root, class: flag.modifier })
  assert.ok(flag.cards.some(entry => entry.flag_direction === 'right'))
  assert.deepEqual(options.isMediaRight, { part: root, class: 'usa-card--media-right' })
  assert.ok(media.cards.some(entry => entry.header_first))
  assert.deepEqual(options.isHeaderFirst, { part: root, class: 'usa-card--header-first' })
  assert.equal(options.mediaStyle.part, 'media')
  for (const style of ['inset', 'exdent']) {
    const modifier = 'usa-card__media--' + style
    assert.ok(media.cards.some(entry => entry.media.media_classes === modifier))
    assert.equal(options.mediaStyle.classes[style], modifier)
  }
})

test('Card must name a top-level part as its root and use declared parts as option owners', () => {
  rejectBinding(card, b => { b.root = 'header' }, 'root')
  rejectBinding(card, b => { b.root = 'absent' }, 'root')
  rejectBinding(card, b => { b.root = { selector: '.usa-card', children: [{ part: 'container', min: 1 }] } }, 'root')
  rejectBinding(card, b => delete b.parts.container, 'parts.container')
  rejectBinding(card, b => { b.options.isFlag.part = 'root' }, 'options.isFlag')
})

test('reject a malformed Card wrapper, unknown child or duplicate child with a binding path', () => {
  rejectBinding(card, b => { b.structure.container.wrapper = 'div' }, 'structure.container')
  rejectBinding(card, b => { b.structure.media.children[0].part = 'absent' }, 'structure.media')
  rejectBinding(card, b => b.structure.container.children.push({ part: 'media', min: 0 }), 'structure.container')
})
