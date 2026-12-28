import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { Validator } from '@cfworker/json-schema'
import { components } from './components.mjs'

// https://designsystem.digital.gov/components/overview/ at USWDS 3.14.0.
// The package directory also includes helpers, bundles, templates and layout utilities.
const catalog = [
  'accordion', 'alert', 'banner', 'breadcrumb', 'button', 'button-group', 'card', 'character-count',
  'checkbox', 'collection', 'combo-box', 'data-visualizations', 'date-picker', 'date-range-picker',
  'file-input', 'footer', 'form', 'header', 'icon', 'icon-list', 'identifier', 'in-page-navigation',
  'input-mask', 'input-prefix-suffix', 'language-selector', 'link', 'list', 'memorable-date', 'modal',
  'pagination', 'process-list', 'prose', 'radio', 'range-slider', 'search', 'select', 'side-navigation',
  'site-alert', 'step-indicator', 'summary-box', 'table', 'tag', 'text-input', 'time-picker', 'tooltip',
  'typography', 'validation',
]
const packages = {
  'data-visualizations': [],
  'range-slider': ['usa-range'],
  'side-navigation': ['usa-sidenav'],
  'text-input': ['usa-input', 'usa-textarea'],
  typography: [],
}

test('cover the USWDS component overview with only official implementations', () => {
  assert.deepEqual(Object.keys(components).sort(), catalog)
  for (const component of Object.values(components)) {
    const { name, meta, documentBlocks } = component
    const slug = name === 'radio' ? 'radio-buttons' : name
    assert.equal(meta.documentationUrl, `https://designsystem.digital.gov/components/${slug}/`)
    assert.ok(documentBlocks.some(block => block.type === 'accessibility'), name)
    const expected = packages[name] ?? ['usa-' + name]
    assert.deepEqual(component.implementations ?? [], expected.map(componentName => ({
      platform: 'web', componentName, package: '@uswds/uswds',
    })), name)
    for (const pkg of expected)
      assert.ok(existsSync(new URL(`node_modules/@uswds/uswds/packages/${pkg}/_index.scss`, import.meta.url)), pkg)
    if (expected.length) assert.ok(component.anatomy?.length, name)
  }
})

test('anatomy and slots refer to declared parts', () => {
  for (const { name, anatomy = [], slots = [] } of Object.values(components)) {
    const parts = new Set(anatomy.map(part => part.name))
    assert.equal(parts.size, anatomy.length, name)
    for (const part of anatomy)
      for (const child of part.contains ?? []) assert.ok(parts.has(child), name + '.' + child)
    for (const slot of slots)
      if (slot.part) assert.ok(parts.has(slot.part), name + '.' + slot.part)
  }
})

test('button group accepts one or more buttons in its default slot', () => {
  const group = components['button-group']
  assert.deepEqual(group.slots.map(slot => slot.name), ['default'])
  const [slot] = group.slots
  assert.equal(slot.part, 'item')
  assert.deepEqual(slot.accepts, [part('button-group', 'button').component])
  assert.equal(slot.min, 1)
  assert.equal(slot.max, undefined)
  assert.equal(slot.collection, undefined)
})

test('search configures the hidden field label separately from submit content', () => {
  const { options, slots } = components.search
  assert.equal(options.label.type, 'string')
  assert.equal(options.label.default, 'Search')
  assert.equal(part('search', 'label'), undefined)
  assert.deepEqual(slots.map(slot => slot.name), ['submit'])
})

test('required collection slots and their array options reject empty collections', () => {
  for (const { name, slots = [], options } of Object.values(components)) {
    for (const slot of slots) {
      if (!slot.collection) continue
      const id = name + '.' + slot.name
      if (part(name, slot.part).required) assert.ok(slot.min >= 1, id)
      if (slot.min > 0) {
        const schema = options[slot.collection]
        assert.equal(schema.type, 'array', id)
        assert.equal(new Validator(schema, '2020-12').validate([]).valid, false, id)
      }
    }
  }
})

function collectionItems(id) {
  const { slots, options } = components[id]
  assert.deepEqual(slots.map(slot => slot.name), ['default'])
  const [slot] = slots
  assert.equal(slot.part, 'item')
  assert.equal(slot.collection, 'items')
  assert.equal(slot.min, 1, id)
  assert.ok(part(id, 'list').contains.includes(slot.part))
  return new Validator(options[slot.collection], '2020-12')
}

test('icon list accepts stock rich and plain entries and requires a named icon and content', () => {
  const items = collectionItems('icon-list')
  for (const variant of ['', '~simple-content', '~rich-content', '~custom-size', '~custom-size-rich']) {
    const stock = fixture('icon-list', variant)
    assert.ok(items.validate(stock.items).valid, variant)
  }
  for (const item of [{ icon: { name: 'check' } }, { content: 'Ready' },
    { icon: {}, content: 'Ready' }, { icon: { name: 'check', color: 1 }, content: 'Ready' }])
    assert.equal(items.validate([item]).valid, false)
})

test('process list allows heading-only steps and rich instructions without supplying a marker', () => {
  const items = collectionItems('process-list')
  assert.ok(items.validate([{ heading: 'Apply' }, { heading: 'Review', content: '<ul><li>Check the dates</li></ul>' }]).valid)
  assert.equal(items.validate([{ content: 'Missing heading' }]).valid, false)
  assert.equal(items.validate([{ heading: 'Apply', content: 1 }]).valid, false)
})

test('collection supports linked headings, optional images or dates and grouped metadata', () => {
  const items = collectionItems('collection')
  const link = { heading: 'Application deadlines', href: '/deadlines' }
  assert.ok(items.validate([
    link,
    { ...link, media: { date: '2026-12-15' }, description: 'Apply by this date.' },
    { ...link, media: { src: '/calendar.svg', alt: '' }, metadata: [
      { label: 'More information', items: ['By the review team'] },
      { label: 'Topics', items: ['Grants', 'Funding'] },
    ] },
  ]).valid)
  for (const invalid of [{ heading: 'Missing destination' }, { href: '/' }, { ...link, media: { src: '/calendar.svg' } },
    { ...link, media: { src: '/calendar.svg', alt: '', date: '2026-12-15' } },
    { ...link, metadata: [{ label: 'Topics', items: 'Grants' }] }])
    assert.equal(items.validate([invalid]).valid, false, JSON.stringify(invalid))
})

test('breadcrumb repeats an item for each labeled entry in the trail', () => {
  const trail = collectionItems('breadcrumb')
  assert.ok(trail.validate([{ label: 'Home', href: '/' }, { label: 'Contact', isCurrent: true }]).valid)
  for (const invalid of ['Home', ['Home'], [{}], [{ label: 1 }], [{ label: 'Home', href: true }],
    [{ label: 'Home', isCurrent: 'true' }]])
    assert.equal(trail.validate(invalid).valid, false, JSON.stringify(invalid))
})

test('side navigation preserves stock sublists and current links with flat levels', () => {
  const items = collectionItems('side-navigation')
  function flatten(links, level = 1) {
    return links.flatMap(({ current, subnav = [], ...link }) => [
      { ...link, level, ...(current === undefined ? {} : { isSelected: current }) },
      ...flatten(subnav, level + 1),
    ])
  }
  for (const variant of ['', '~one-level', '~two-levels', '~three-levels']) {
    const file = `node_modules/@uswds/uswds/packages/usa-sidenav/src/usa-sidenav${variant}.json`
    const stock = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
    const flat = flatten(stock.items)
    assert.ok(items.validate(flat).valid, variant)
    const tree = []
    const parents = []
    for (const { level, isSelected, ...link } of flat) {
      if (isSelected !== undefined) link.current = isSelected
      const siblings = level === 1 ? tree : (parents[level - 2].subnav ??= [])
      siblings.push(link)
      parents[level - 1] = link
    }
    assert.deepEqual(tree, stock.items, variant)
  }
})

test('side navigation uses Spectrum defaults and supports link destinations', () => {
  const items = collectionItems('side-navigation')
  const fields = components['side-navigation'].options.items.items.properties
  assert.equal(fields.level.default, 1)
  assert.equal(fields.isSelected.default, false)
  assert.ok(items.validate([{ label: 'Benefits', href: '/benefits' }]).valid)
  assert.equal(items.validate([{}]).valid, false)
  for (const invalid of [{ label: 1 }, { href: false }, { isSelected: 'true' },
    { level: 0 }, { level: 1.5 }, { level: 4 }]) {
    const entry = { label: 'Benefits', ...invalid }
    assert.equal(items.validate([entry]).valid, false, JSON.stringify(entry))
  }
})

test('table repeats rows, column headers and cells under separate hosts', () => {
  const { slots } = components.table
  const caption = slots.find(slot => slot.name === 'caption')
  assert.equal(caption.part, 'caption')
  assert.equal(caption.collection, undefined)
  const collections = slots.filter(slot => slot.collection)
  assert.equal(collections.length, 3)
  for (const [name, host, option] of [
    ['row', 'grid', 'rows'], ['column-header', 'column-header-row', 'columns'], ['cell', 'row', 'columns'],
  ]) {
    const slot = collections.find(slot => slot.name === name)
    assert.equal(slot.part, name)
    assert.equal(slot.collection, option)
    assert.equal(slot.min, 1)
    assert.ok(part('table', host).contains.includes(name))
  }
})

test('table accepts a single column and row and requires a cell per row', () => {
  const { columns, rows } = components.table.options
  const columnList = new Validator(columns, '2020-12')
  const rowList = new Validator(rows, '2020-12')
  assert.equal(rowList.validate([{}]).valid, false)
  assert.ok(columnList.validate([{ key: 'state', label: 'State', type: 'text' }]).valid)
  assert.ok(rowList.validate([{ state: 'Hawaii' }]).valid)
})

test('table rejects an empty sort override but accepts zero', () => {
  const rows = new Validator(components.table.options.rows, '2020-12')
  const valid = sortValue => rows.validate([{ score: { value: 'None', sortValue } }]).valid
  assert.equal(valid(''), false)
  assert.ok(valid(0))
  assert.ok(valid('0'))
})

test('table preserves stock column labels, row headers and values by column key', () => {
  const columns = new Validator(components.table.options.columns, '2020-12')
  const rows = new Validator(components.table.options.rows, '2020-12')
  for (const variant of ['', '~borderless', '~striped', '--scrollable/usa-table--scrollable']) {
    const file = `node_modules/@uswds/uswds/packages/usa-table/src/usa-table${variant}.json`
    const { thead, tbody } = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
    const fields = thead.map(({ title }, index) => ({
      key: 'col' + index, label: title, type: 'text', isRowHeader: tbody[0][index].scope === 'row',
    }))
    const data = tbody.map(row => Object.fromEntries(row.map((cell, i) => [fields[i].key, cell.title])))
    assert.ok(columns.validate(fields).valid, variant)
    assert.ok(rows.validate(data).valid, variant)
    assert.deepEqual(fields.map(field => ({ title: field.label, scope: 'col' })), thead)
    assert.deepEqual(data.map(row => fields.map(({ key, isRowHeader }) =>
      isRowHeader ? { title: row[key], scope: 'row' } : { title: row[key] })), tbody)
  }
})

test('table distinguishes grouped labels, displayed values and sort overrides', () => {
  const columns = new Validator(components.table.options.columns, '2020-12')
  const rows = new Validator(components.table.options.rows, '2020-12')
  const order = { key: 'order', label: 'Order admitted', type: 'number', isSortable: true, sortDirection: 'descending' }
  assert.ok(columns.validate([order]).valid)
  assert.equal(columns.validate([order, { ...order, key: 'other' }]).valid, false)
  assert.equal(columns.validate([{ key: 'date', label: 'Date', type: 'date', sortDirection: 'ascending' }]).valid, false)
  assert.ok(rows.validate([{ order: { value: '50th', sortValue: 50 } }, { order: 49 }]).valid)
  assert.ok(columns.validate(['2017', '2018'].map(group =>
    ({ key: 'gdp' + group, label: '%GDP', type: 'number', group }))).valid)
  for (const invalid of [{}, { ...order, key: '' }, { ...order, type: 'widget' },
    { ...order, isSortable: false }, { ...order, sortDirection: 'down' }, { ...order, isRowHeader: 1 }])
    assert.equal(columns.validate([invalid]).valid, false, JSON.stringify(invalid))
  for (const invalid of [['50th'], { order: true }, { order: { sortValue: 50 } },
    { order: { value: '50th', sortValue: [] } }])
    assert.equal(rows.validate([invalid]).valid, false, JSON.stringify(invalid))
})

test('Boolean options and visual parts follow the Adobe naming rules', () => {
  for (const { name, options = {}, anatomy = [] } of Object.values(components)) {
    for (const [key, option] of Object.entries(options))
      if (option.type === 'boolean') assert.match(key, /^(is|has)[A-Z]/, name + '.' + key)
    for (const part of anatomy)
      assert.doesNotMatch(part.name, /^(root|wrapper|slot|host|view|pseudo)$/, name + '.' + part.name)
  }
})

test('embedded components and presence conditions resolve in the catalog', () => {
  for (const { name, anatomy = [], states = [], options = {} } of Object.values(components)) {
    for (const part of anatomy) {
      const label = name + '.' + part.name
      if (part.component) {
        assert.notEqual(part.component, name, label)
        assert.ok(Object.hasOwn(components, part.component), label)
        assert.ok(!components[part.component].lifecycle?.deprecated, label)
      }
      if (!part.presentWhen) continue
      assert.ok(!part.required, label)
      for (const state of part.presentWhen.states ?? [])
        assert.ok(states.some(s => s.name === state), label)
      for (const [key, value] of Object.entries(part.presentWhen.options ?? {})) {
        const option = options[key]
        assert.ok(option, label)
        for (const choice of [value].flat()) {
          if (option.values) assert.ok(option.values.some(v => v.value === choice), label)
          else assert.equal(typeof choice, option.type, label)
        }
      }
    }
  }
})

const part = (component, name) => components[component].anatomy.find(p => p.name === name)

function fixture(id, variant = '') {
  const file = `node_modules/@uswds/uswds/packages/usa-${id}/src/content/usa-${id}${variant}.json`
  return JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
}

test('plain alerts have no icon and status alerts can suppress theirs', () => {
  for (const [id, statuses] of [
    ['alert', ['info', 'success', 'warning', 'error', 'emergency']],
    ['site-alert', ['info', 'emergency']],
  ]) {
    const { type, hasIcon } = components[id].options
    assert.equal(fixture(id).modifier, '')
    assert.equal(type.default, 'plain')
    assert.ok(type.values.some(option => option.value === 'plain'))
    assert.equal(hasIcon.default, true)
    assert.deepEqual(part(id, 'icon').presentWhen.options, { hasIcon: true, type: statuses })
    for (const status of statuses)
      assert.equal(fixture(id, '~' + status).modifier, `usa-${id}--${status}`)
  }
})

test('site alerts support a list in place of the text paragraph', () => {
  const emergency = fixture('site-alert', '~emergency-list')
  assert.match(emergency.list, /class="usa-list"/)
  assert.equal(emergency.text, '')
  assert.equal(part('site-alert', 'list').component, 'list')
  for (const name of ['list', 'text']) {
    assert.equal(part('site-alert', name).required, false)
    assert.ok(part('site-alert', 'announcement').contains.includes(name))
    assert.ok(components['site-alert'].slots.some(slot => slot.part === name))
  }
})

test('only visible parts are required across states and supported layouts', () => {
  for (const [component, state, parts] of [
    ['accordion', 'expanded', ['content']],
    ['banner', 'expanded', ['content']],
    ['combo-box', 'expanded', ['list']],
    ['language-selector', 'expanded', ['list', 'option']],
    ['date-picker', 'expanded', ['calendar']],
    ['time-picker', 'expanded', ['list', 'option']],
    ['table', 'header-visible', ['column-header-row', 'column-header']],
    ['tooltip', 'visible', ['content']],
    ['modal', 'open', ['dialog', 'heading', 'content', 'footer', 'button-group', 'close']],
  ]) {
    for (const name of parts) assert.deepEqual(part(component, name).presentWhen.states, [state], component + '.' + name)
  }
  assert.deepEqual(part('combo-box', 'option').presentWhen.states, ['expanded', 'has-results'])
  assert.deepEqual(part('combo-box', 'message').presentWhen.states, ['expanded', 'no-results'])
  for (const view of ['day', 'month', 'year'])
    assert.deepEqual(part('date-picker', view).presentWhen.states, ['expanded', 'choosing-' + view])
  assert.deepEqual(part('footer', 'signup').presentWhen.options, { size: 'big' })
  assert.equal(part('header', 'navigation').required, false)
  assert.equal(part('header', 'item').required, false)
})

test('every open modal has a heading even when the body or footer is omitted', () => {
  assert.ok(!Object.hasOwn(components.modal.options, 'hasHeading'))
  assert.deepEqual(part('modal', 'heading').presentWhen, { states: ['open'] })
  assert.deepEqual(part('modal', 'content').presentWhen.options, { hasContent: true })
  const footer = part('modal', 'footer')
  assert.deepEqual(footer.presentWhen.options, { hasFooter: true })
  assert.ok(footer.contains.includes('button-group'))
  assert.deepEqual(part('modal', 'button-group').presentWhen, footer.presentWhen)
  assert.deepEqual(part('modal', 'close').presentWhen.options, { isForcedAction: false })
})

test('time picker uses the combo box controls and clears a displayed selection in either list state', () => {
  const picker = part('time-picker', 'picker')
  assert.equal(picker.component, 'combo-box')
  for (const name of ['field', 'clear', 'toggle', 'list']) assert.ok(picker.contains.includes(name))
  for (const id of ['combo-box', 'time-picker'])
    assert.deepEqual(part(id, 'clear').presentWhen, { states: ['has-selection'] })
})

test('file input distinguishes previews, rejected file types and form validation', () => {
  assert.ok(fixture('file-input', '~specific').accept)
  const invalid = fixture('file-input', '~error')
  assert.ok(invalid.error && !invalid.accept)
  for (const [name, state, trigger] of [
    ['preview', 'has-files', undefined],
    ['error', 'rejected', undefined],
    ['validation-message', 'invalid', 'prop'],
  ]) {
    assert.deepEqual(part('file-input', name).presentWhen, { states: [state] })
    assert.equal(components['file-input'].states.find(s => s.name === state).trigger, trigger)
  }
})

test('date picker navigation differs between the day and year views', () => {
  const calendar = part('date-picker', 'calendar')
  for (const [name, view] of [['navigation', 'choosing-day'], ['year-range-navigation', 'choosing-year']]) {
    assert.ok(calendar.contains.includes(name))
    assert.deepEqual(part('date-picker', name).presentWhen.states, ['expanded', view])
  }
})

test('composite parts identify the USWDS components they embed', () => {
  for (const [host, name, child] of [
    ['date-range-picker', 'start', 'date-picker'],
    ['date-range-picker', 'end', 'date-picker'],
    ['header', 'search', 'search'],
    ['search', 'submit', 'button'],
    ['button-group', 'button', 'button'],
    ['modal', 'content', 'prose'],
    ['modal', 'button-group', 'button-group'],
    ['icon-list', 'icon', 'icon'],
    ['memorable-date', 'month', 'select'],
    ['memorable-date', 'day', 'text-input'],
    ['memorable-date', 'year', 'text-input'],
    ['date-picker', 'field', 'text-input'],
    ['validation', 'field', 'text-input'],
    ['validation', 'alert', 'alert'],
    ['language-selector', 'trigger', 'button'],
    ['collection', 'heading', 'link'],
  ]) assert.equal(part(host, name).component, child, host + '.' + name)
})

test('persistent and derived states do not imply an interaction or configurable property', () => {
  for (const [id, names] of Object.entries({
    accordion: ['expanded', 'collapsed'],
    banner: ['expanded', 'collapsed'],
    'language-selector': ['expanded', 'collapsed'],
    modal: ['open', 'closed'],
    'combo-box': ['collapsed', 'has-selection'],
    'time-picker': ['collapsed', 'has-selection'],
    'date-picker': ['collapsed'],
    'character-count': ['over-limit'],
    link: ['visited'],
    tooltip: ['hidden'],
    'in-page-navigation': ['visible', 'has-headings'],
    pagination: ['has-previous-page', 'has-next-page', 'meets-minimum-width'],
    'step-indicator': ['meets-minimum-width'],
    table: ['header-visible'],
  })) {
    for (const name of names)
      assert.equal(components[id].states.find(s => s.name === name).trigger, undefined, id + '.' + name)
  }
  for (const id of ['checkbox', 'radio'])
    assert.equal(components[id].states.find(s => s.name === 'checked').trigger, 'prop')
})

test('slots and visual groups identify the part enclosing their content', () => {
  assert.deepEqual(part('header', 'navigation').contains, ['close', 'item', 'search'])
  assert.deepEqual(part('header', 'search').presentWhen.options, { hasSearch: true })
  assert.deepEqual(part('input-prefix-suffix', 'group').contains, ['prefix', 'field', 'suffix'])
  assert.ok(!part('range-slider', 'track').contains?.includes('thumb'))
  assert.equal(part('validation', 'alert').required, false)
  assert.deepEqual(part('validation', 'alert').contains, ['checklist'])
  assert.equal(part('validation', 'checklist').required, true)
})
