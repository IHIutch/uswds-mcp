const code = value => '`' + value + '`'
const list = values => values.map(code).join(', ')

const triggerLabels = { prop: 'Property', interaction: 'Interaction' }

function table(headers, rows) {
  const row = cells => '| ' + cells.join(' | ') + ' |'
  return [row(headers), row(headers.map(() => '---')), ...rows.map(row)].join('\n')
}

function itemFields(schema, prefix = '') {
  const lines = []
  for (const [key, field] of Object.entries(schema.properties ?? {})) {
    const path = prefix + key
    const conditional = schema.oneOf?.some(branch => branch.required?.includes(key))
    const status = schema.required?.includes(key) ? 'required' : conditional ? 'conditional' : 'optional'
    const type = field.type === 'array' ? field.items.type + '[]' : [field.type].flat().join(' or ')
    lines.push(`${code(path)} (${type}, ${status}) — ${field.description}`)
    if (field.properties) lines.push(...itemFields(field, path + '.'))
    if (field.items?.properties) lines.push(...itemFields(field.items, path + '[].'))
  }
  return lines
}

function optionsTable(options) {
  return table(['Option', 'What it changes'], Object.entries(options).map(([name, option]) => {
    const details = [option.description]
    if (option.values) details.push('**Allowed values** ' + list(option.values.map(v => v.value)))
    if (option.minimum != null) details.push('**Minimum** ' + code(option.minimum))
    if (option.default != null) details.push('**Default** ' + code(option.default))
    if (option.items) details.push(...itemFields(option.items))
    return [code(name) + '<br>' + option.type, details.join('<br>')]
  }))
}

function slotContent(slot) {
  const details = [slot.description]
  if (slot.collection)
    details.push(`Repeats ${code(slot.part)} for each entry in ${code(slot.collection)}.`)
  else if (slot.part && slot.part !== slot.name)
    details.push(`Appears in ${code(slot.part)}.`)
  if (slot.accepts) details.push('**Preferred components** ' + list(slot.accepts))
  if (slot.min != null) details.push('**Minimum** ' + code(slot.min))
  return details.join('<br>')
}

function presence({ states = [], options = {} }) {
  const conditions = states.map(code)
  for (const [name, value] of Object.entries(options))
    conditions.push(code(name) + ' is ' + [value].flat().map(code).join(' or '))
  return ' Shown only when ' + conditions.join(' and ') + '.'
}

function anatomyList(parts, declarations) {
  const byName = new Map(parts.map(part => [part.name, part]))
  const children = new Set(parts.flatMap(part => part.contains ?? []))
  function render(part, indent = '') {
    const status = part.presentWhen ? 'Conditional' : part.required ? 'Required' : 'Optional'
    let line = `${indent}- ${code(part.name)} <Badge type="info" text="${status}" /> ${part.description}`
    if (part.presentWhen) line += presence(part.presentWhen)
    if (part.component) {
      const child = declarations[part.component]
      line += ` See [${child.displayName}](/components/${child.name}).`
    }
    return [line, ...(part.contains ?? []).map(child => render(byName.get(child), indent + '  '))].join('\n')
  }
  return parts.filter(part => !children.has(part.name)).map(part => render(part)).join('\n')
}

export function componentPage(entry, { version, declarations, warning }) {
  const { name, displayName, description, meta, documentBlocks, implementations, options,
    anatomy, slots, states, accessibility } = entry
  const blocks = type => documentBlocks.filter(block => block.type === type).map(block => block.content)
  const page = [
    `---
title: ${JSON.stringify(displayName)}
description: ${JSON.stringify(description)}
---`,
    `# ${displayName}`,
    description + (implementations ? '' : ' <Badge type="info" text="Guidance only" />'),
    `${code(name)} · [USWDS guidance](${meta.documentationUrl}) · <a href="${new URL(entry.$id).pathname}" download>Download JSON</a>`,
    '## Usage', ...blocks('purpose'),
  ]
  for (const text of blocks('guideline')) {
    page.push(text === warning ? `::: warning\n${text}\n:::` : text)
  }
  for (const block of documentBlocks.filter(block => block.type === 'do-dont'))
    page.push(block.content, table(['Do', 'Avoid'], [[block.do, block.dont]]))

  if (options) page.push('## Options', optionsTable(options))
  if (anatomy) page.push('## Anatomy', anatomyList(anatomy, declarations))
  if (slots) page.push('## Content slots', table(['Slot', 'Content'], slots.map(slot => [
    code(slot.name), slotContent(slot),
  ])))
  if (states) page.push('## States', table(['State', 'Trigger', 'What happens'], states.map(state => [
    code(state.name), triggerLabels[state.trigger] ?? 'Unspecified', state.description,
  ])))

  page.push('## Accessibility', ...blocks('accessibility'))
  if (accessibility) {
    const { role, focusable, intents, keyboardIntents } = accessibility
    const rows = []
    if (role) rows.push(['Role', code(role)])
    if (focusable != null) rows.push(['Keyboard focus by default', focusable ? 'Yes' : 'No'])
    if (intents) rows.push(['Actions', list(intents)])
    if (keyboardIntents) rows.push(['Keyboard actions', list(keyboardIntents)])
    page.push(table(['Attribute', 'Value'], rows))
  }

  page.push('## Design data')
  if (implementations)
    page.push(`USWDS ${version} provides ${list(implementations.map(item => item.componentName))} in ${code(implementations[0].package)}.`)
  if (name === 'accordion')
    page.push('See the [Accordion implementation contract](/accordion) for markup rules, interaction tests and Sass settings.')
  page.push(`Call [${code('get_component')} on ${code('/mcp')}](/design-data#look-up-a-button) with these arguments.`,
    '```json\n{ "component": "' + name + '", "view": "declaration" }\n```',
    `[Read the schema guide](/design-data#read-the-schema) · [Open the JSON declaration](${new URL(entry.$id).pathname})`)
  return page.join('\n\n') + '\n'
}
