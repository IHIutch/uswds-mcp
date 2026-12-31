import assert from 'node:assert/strict'
import test from 'node:test'
import { components } from './components.mjs'
import { htmlExtensions } from './scripts/html-binding.mjs'

const { accordion, alert, checkbox } = components
const schema = htmlExtensions(accordion)
const namespace = 'com.uswds-mcp.html'

test('the published Accordion binding validates without changing its data', () => {
  assert.deepEqual(schema.parse(accordion.$extensions), accordion.$extensions)
})

test('Checkbox uses its visual container as the HTML root', () => {
  const { implementation, root, parts } = checkbox.$extensions[namespace]
  assert.equal(implementation, '@uswds/uswds')
  assert.equal(root, 'container')
  const container = checkbox.anatomy.find(part => part.name === root)
  assert.equal(container.required, true)
  assert.deepEqual(container.contains, ['control', 'label'])
  assert.equal(parts[root].selector, '.usa-checkbox')
  assert.deepEqual(parts[root].elements, ['div'])
})

test('each Checkbox pairs its input with the immediately following label', () => {
  const { root, parts, structure } = checkbox.$extensions[namespace]
  assert.deepEqual(structure[root].children, [
    { part: 'control', min: 1, max: 1 },
    { part: 'label', min: 1, max: 1 },
  ])
  assert.equal(parts.control.selector, '.usa-checkbox__input')
  assert.deepEqual(parts.control.elements, ['input'])
  assert.deepEqual(parts.control.attributes.type, { required: true, value: 'checkbox' })
  assert.deepEqual(parts.control.attributes.id, { required: true })
  assert.deepEqual(parts.control.attributes['data-indeterminate'], { required: false })
  assert.equal(parts.label.selector, '.usa-checkbox__label')
  assert.deepEqual(parts.label.elements, ['label'])
  assert.deepEqual(parts.label.attributes.for, { required: true, references: 'control.id', scope: 'component' })
  assert.deepEqual(structure.label.children, [{ part: 'description', min: 0, max: 1 }])
  assert.equal(parts.description.selector, '.usa-checkbox__label-description')
  assert.deepEqual(parts.description.elements, ['span'])
})

test('Checkbox is plain by default and puts the tile modifier on the input', () => {
  assert.equal(checkbox.options.isTile.default, false)
  assert.deepEqual(checkbox.$extensions[namespace].options.isTile, { part: 'control', class: 'usa-checkbox__input--tile' })
})

test('Checkbox keeps both marks in visual anatomy without authored children', () => {
  const { parts, structure } = checkbox.$extensions[namespace]
  assert.deepEqual(checkbox.anatomy.find(part => part.name === 'control').contains, ['checkmark', 'dash'])
  assert.equal(parts.checkmark, null)
  assert.equal(parts.dash, null)
  assert.equal(structure.control, undefined)
})

test('Alert allows a heading-free body and requires the message even without an icon', () => {
  const { root, parts, structure } = alert.$extensions[namespace]
  assert.equal(root, 'container')
  assert.equal(parts[root].selector, '.usa-alert')
  assert.deepEqual(parts[root].attributes.role, { required: false })
  assert.equal(structure[root].wrapper, '.usa-alert__body')
  assert.deepEqual(structure[root].children, [
    { part: 'heading', min: 0, max: 1 },
    { part: 'text', min: 1, max: 1 },
  ])
  assert.equal(parts.heading.selector, '.usa-alert__heading')
  assert.deepEqual(parts.heading.elements, ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
  assert.equal(parts.text.selector, '.usa-alert__text')
})

test('Alert binds status, slim and no-icon classes independently on the container', () => {
  const { type, isSlim, hasIcon } = alert.$extensions[namespace].options
  assert.equal(type.part, 'container')
  assert.equal(type.classes.plain, null)
  for (const { value } of alert.options.type.values)
    if (value !== 'plain') assert.equal(type.classes[value], 'usa-alert--' + value)
  assert.deepEqual(isSlim, { part: 'container', class: 'usa-alert--slim' })
  assert.deepEqual(hasIcon, { part: 'container', class: 'usa-alert--no-icon', when: false })
})

function rejectBinding(component, edit, path) {
  const input = structuredClone(component.$extensions)
  edit(input[namespace])
  const result = htmlExtensions(component).safeParse(input)
  assert.equal(result.success, false)
  assert.ok(result.error.issues.some(issue => issue.path.join('.').startsWith(namespace + '.' + path)), result.error.message)
}

test('reject invalid Checkbox references and option owners with binding paths', () => {
  rejectBinding(checkbox, b => { b.parts.label.attributes.for.references = 'missing.id' }, 'parts.label.attributes.for')
  rejectBinding(checkbox, b => { b.parts.label.attributes.for.scope = 'item' }, 'parts.label.attributes.for')
  rejectBinding(checkbox, b => { b.parts.control.attributes.id.required = false }, 'parts.control.attributes.id')
  rejectBinding(checkbox, b => { b.options.isTile.part = 'unknown' }, 'options.isTile')
})

test('reject misplaced or unbound Checkbox children and missing structure for authored children', () => {
  rejectBinding(checkbox, b => { b.structure.container.children[1].part = 'description' }, 'structure.container')
  rejectBinding(checkbox, b => { b.parts.label = null }, 'structure.container.children.1.part')
  rejectBinding(checkbox, b => delete b.structure.label, 'structure.label')
})

test('reject an unknown Alert type mapping with a binding path', () => {
  rejectBinding(alert, b => { b.options.type.classes.danger = 'usa-alert--danger' }, 'options.type.classes')
})

test('reject impossible Alert heading cardinality with a binding path', () => {
  rejectBinding(alert, b => { b.structure.container.children[0].min = 2 }, 'structure.container.children.0')
})

test('the Alert root must name a top-level part with an authored element', () => {
  rejectBinding(alert, b => { b.root = { selector: '.usa-alert' } }, 'root')
  rejectBinding(alert, b => { b.root = 'body' }, 'root')
  rejectBinding(alert, b => { b.root = 'heading' }, 'root')
  rejectBinding(alert, b => { b.parts.container = null }, 'root')
})

test('the Alert icon needs an explicit null binding and cannot act as an HTML element', () => {
  assert.equal(alert.$extensions[namespace].parts.icon, null)
  rejectBinding(alert, b => delete b.parts.icon, 'parts.icon')
  rejectBinding(alert, b => b.structure.container.children.push({ part: 'icon', min: 1 }), 'structure.container')
  rejectBinding(alert, b => { b.options.hasIcon.part = 'icon' }, 'options.hasIcon.part')
})

for (const [description, edit, path] of [
  ['a missing anatomy binding', b => delete b.parts.heading, 'parts.heading'],
  ['an undeclared part', b => { b.parts.extra = b.parts.trigger }, 'parts'],
  ['a malformed selector', b => { b.parts.trigger.selector = 'button' }, 'parts.trigger.selector'],
  ['a misspelled constraint', b => { b.parts.trigger.element = 'button' }, 'parts.trigger'],
  ['an invalid attribute value list', b => { b.parts.trigger.attributes['aria-expanded'].values = [] }, 'parts.trigger.attributes.aria-expanded'],
  ['a missing reference scope', b => delete b.parts.trigger.attributes['aria-controls'].scope, 'parts.trigger.attributes.aria-controls'],
  ['component scope inside an item', b => { b.parts.trigger.attributes['aria-controls'].scope = 'component' }, 'parts.trigger.attributes.aria-controls'],
  ['a reference outside the item', b => { b.parts.trigger.attributes['aria-controls'].references = 'container.id' }, 'parts.trigger.attributes.aria-controls'],
  ['an optional panel ID', b => { b.parts.content.attributes.id.required = false }, 'parts.content.attributes.id'],
  ['a null binding for a referenced panel', b => { b.parts.content = null }, 'parts.content.attributes.id'],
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
