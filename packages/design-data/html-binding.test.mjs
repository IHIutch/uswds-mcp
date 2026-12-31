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

function rejectsBinding(component, description, edit, path) {
  test('reject ' + description + ' with a binding path', () => {
    const input = structuredClone(component.$extensions)
    edit(input[namespace])
    const result = htmlExtensions(component).safeParse(input)
    assert.equal(result.success, false)
    assert.ok(result.error.issues.some(issue => issue.path.join('.').startsWith(namespace + '.' + path)), result.error.message)
  })
}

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
  ['a duplicate sibling', b => b.structure.container.repeat.push('heading'), 'structure.container'],
  ['an undeclared sibling', b => b.structure.container.repeat.push('absent'), 'structure.container'],
  ['an impossible range', b => { b.structure.heading.children[0].min = 2 }, 'structure.heading'],
  ['an unknown option owner', b => { b.options.isBordered.part = 'unknown' }, 'options.isBordered'],
  ['a missing option value', b => delete b.options.iconPosition.classes.end, 'options.iconPosition.classes.end'],
  ['a different implementation', b => { b.implementation = 'other' }, 'implementation'],
]) rejectsBinding(accordion, description, edit, path)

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

const textInput = components['text-input']

test('Text Input selects the Core control and links its label, including Search', () => {
  const { parts, options } = textInput.$extensions[namespace]
  const mapping = options.isMultiline
  assert.equal(mapping.part, 'field')
  for (const [multiline, element, component] of [[false, 'input', 'usa-input'], [true, 'textarea', 'usa-textarea']]) {
    assert.equal(mapping.implementations[multiline], component)
    const control = parts.field.implementations[component]
    assert.equal(control.selector, '.' + component)
    assert.deepEqual(control.elements, [element])
  }
  assert.equal(parts.label.selector, '.usa-label')
  assert.deepEqual(parts.label.elements, ['label'])
  assert.deepEqual(parts.label.alternative, {
    selector: '.usa-sr-only', when: { part: 'field', element: 'input', attribute: 'type', value: 'search' },
  })
  assert.deepEqual(parts.label.attributes.for, { required: true, references: 'field.id', scope: 'component' })
})

test('Text Input describes either control with an optional hint and the required error alert on error', () => {
  const { parts, structure } = textInput.$extensions[namespace]
  const anatomy = name => textInput.anatomy.find(part => part.name === name)
  const hint = anatomy('help-text')
  assert.equal(hint.required, false)
  assert.equal(hint.presentWhen, undefined)
  assert.equal(parts['help-text'].selector, '.usa-hint')
  assert.deepEqual(parts.field.attributes['aria-describedby'], {
    references: ['help-text.id', 'error.id'], separator: 'space', scope: 'component', required: 'when-present',
  })
  assert.deepEqual(anatomy('error').presentWhen.states, ['error'])
  assert.deepEqual(parts.error.elements, ['span'])
  assert.equal(parts.error.selector, '.usa-error-message')
  assert.deepEqual(parts.error.attributes.role, { required: true, value: 'alert' })
  assert.equal(parts.field.classesByState.error, 'usa-input--error')
  assert.equal(parts.label.classesByState.error, 'usa-label--error')
  assert.deepEqual(anatomy('container').presentWhen.states, ['error'])
  assert.deepEqual(parts.container.elements, ['div'])
  assert.equal(parts.container.selector, '.usa-form-group')
  assert.equal(parts.container.classesByState.error, 'usa-form-group--error')
  assert.deepEqual(structure.container.children.map(({ part, min }) => [part, min]),
    [['label', 1], ['help-text', 0], ['error', 1], ['field', 1]])
})

for (const [description, edit, path] of [
  ['an undeclared control', b => {
    b.parts.field.implementations.other = b.parts.field.implementations['usa-input']
    delete b.parts.field.implementations['usa-input']
    b.options.isMultiline.implementations.false = 'other'
  }, 'parts.field.implementations.other'],
  ['a repeated control choice', b => { b.options.isMultiline.implementations.true = 'usa-input' }, 'options.isMultiline'],
  ['a dangling label target', b => { b.parts.label.attributes.for.references = 'missing.id' }, 'parts.label.attributes.for'],
  ['a dangling description target', b => {
    b.parts.field.attributes['aria-describedby'].references[1] = 'missing.id'
  }, 'parts.field.attributes.aria-describedby'],
  ['a conditional field ID', b => {
    b.parts.field.attributes.id = b.parts.field.attributes['aria-describedby']
  }, 'parts.field.attributes.id'],
  ['an optional error ID', b => { b.parts.error.attributes.id.required = false }, 'parts.error.attributes.id'],
]) rejectsBinding(textInput, description, edit, path)

const radio = components.radio

test('Radio uses the visual container of one option as its HTML root', () => {
  const { root, parts } = radio.$extensions[namespace]
  assert.equal(root, 'container')
  const container = radio.anatomy.find(part => part.name === root)
  assert.equal(container.required, true)
  assert.deepEqual(container.contains, ['control', 'label'])
  assert.deepEqual(parts[root], { selector: '.usa-radio', elements: ['div'] })
})

test('each standard Radio option pairs its input and label inside one shared group', () => {
  const { root, group, parts, structure } = radio.$extensions[namespace]
  assert.deepEqual(structure[root].children, [
    { part: 'control', min: 1, max: 1 },
    { part: 'label', min: 1, max: 1 },
  ])
  assert.equal(parts.control.selector, '.usa-radio__input')
  assert.deepEqual(parts.control.elements, ['input'])
  assert.deepEqual(parts.control.attributes.type, { required: true, value: 'radio' })
  for (const key of ['id', 'name', 'value']) assert.deepEqual(parts.control.attributes[key], { required: true })
  assert.deepEqual(parts.control.attributes.checked, { required: false })
  assert.equal(parts.label.selector, '.usa-radio__label')
  assert.deepEqual(parts.label.elements, ['label'])
  assert.deepEqual(parts.label.attributes.for, { required: true, references: 'control.id', scope: 'component' })
  assert.equal(group.selector, '.usa-fieldset')
  assert.deepEqual(group.elements, ['fieldset'])
  assert.deepEqual(group.legend, { selector: '.usa-legend', elements: ['legend'] })
  assert.deepEqual(group.sharedAttribute, { part: 'control', attribute: 'name' })
})

test('Radio tiles modify the input and optionally describe the choice inside its label', () => {
  const { options, parts, structure } = radio.$extensions[namespace]
  assert.equal(radio.options.isTile.default, false)
  assert.deepEqual(options.isTile, { part: 'control', class: 'usa-radio__input--tile' })
  assert.deepEqual(structure.label.children, [{ part: 'description', min: 0, max: 1 }])
  // USWDS 3.14.0 usa-radio--tile.twig uses the checkbox class on the second choice.
  assert.deepEqual(parts.description, { selector: '.usa-checkbox__label-description', elements: ['span'] })
})

for (const [description, edit, path] of [
  ['a dangling Radio label', b => { b.parts.label.attributes.for.references = 'missing.id' }, 'parts.label.attributes.for'],
  ['group scope on a Radio label', b => { b.parts.label.attributes.for.scope = 'group' }, 'parts.label.attributes.for'],
  ['item scope on a Radio label', b => { b.parts.label.attributes.for.scope = 'item' }, 'parts.label.attributes.for'],
  ['an unknown tile owner', b => { b.options.isTile.part = 'unknown' }, 'options.isTile'],
  ['an object instead of a root part name', b => { b.root = { selector: '.usa-radio', children: b.structure.container.children } }, 'root'],
  ['an undeclared root', b => { b.root = 'missing' }, 'root'],
  ['a nested control as the root', b => { b.root = 'control' }, 'root'],
  ['a root without an authored element', b => { b.parts.container = null }, 'parts.container'],
  ['a description directly under the container', b => { b.structure.container.children[1].part = 'description' }, 'structure.container'],
  ['a missing shared attribute', b => delete b.parts.control.attributes.name, 'group.sharedAttribute.attribute'],
  ['an optional shared attribute', b => { b.parts.control.attributes.name.required = false }, 'group.sharedAttribute.attribute'],
]) rejectsBinding(radio, description, edit, path)
