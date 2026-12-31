import { z } from 'zod'

const className = z.string().regex(/^[a-z][a-z0-9_-]*$/)
const selector = z.string().regex(/^\.[a-z][a-z0-9_-]*$/)
const name = z.string().regex(/^[a-z][a-z0-9-]*$/)
const elements = z.array(name).min(1)
const element = z.strictObject({ selector, elements })
const required = z.boolean()
const reference = z.string().endsWith('.id')
const scope = z.enum(['item', 'component'])
const attribute = z.union([
  z.strictObject({ required }),
  z.strictObject({ required, value: z.string() }),
  z.strictObject({ required, values: z.array(z.string()).min(1) }),
  z.strictObject({ required, references: reference, scope }),
  // Include the ID of each present target. Omit the attribute if none are present.
  z.strictObject({
    required: z.literal('when-present'),
    references: z.array(reference).min(1)
      .refine(refs => new Set(refs).size === refs.length, 'Duplicate ID reference'),
    separator: z.literal('space'),
    scope,
  }),
])

function partBinding(part, state) {
  return z.strictObject({
    selector: selector.optional(),
    elements: elements.optional(),
    implementations: z.record(name, element).optional(),
    composedBy: selector.optional(),
    alternative: z.strictObject({
      selector,
      when: z.strictObject({ part, element: name, attribute: name, value: z.string() }),
    }).optional(),
    classesByState: z.partialRecord(state, className).optional(),
    attributes: z.record(name, attribute).optional(),
  }).refine(binding => binding.implementations
    ? !binding.selector && !binding.elements
    : !!binding.selector, 'Specify a selector or implementation-specific markup')
}

function optionBinding(option, part) {
  if (option.type === 'boolean') return z.union([
    z.strictObject({ part, class: className }),
    z.strictObject({ part, implementations: z.strictObject({ false: name, true: name }) }),
    z.strictObject({ part, attribute: name, type: z.literal('presence') }),
  ])
  if (option.type !== 'string' || !option.values?.length) return z.never()
  const values = z.enum(option.values.map(entry => entry.value))
  return z.strictObject({ part, classes: z.record(values, className) })
}

const min = z.int().nonnegative()
const unique = keys => new Set(keys).size === keys.length

function children(part) {
  const child = z.strictObject({ part, min, max: z.int().positive().optional() })
    .refine(rule => rule.max === undefined || rule.min <= rule.max, 'Invalid cardinality')
  return z.array(child).min(1).refine(entries => unique(entries.map(entry => entry.part)), 'Duplicate child binding')
}

function structureRule(contains, names) {
  const part = z.enum(contains.filter(key => names.includes(key)))
  return z.union([
    z.strictObject({ repeat: z.array(part).min(1).refine(unique, 'Duplicate child binding'), min }),
    z.strictObject({ children: children(part) }),
  ])
}

function checkReferences({ parts, structure, group }, ctx) {
  if (group) {
    const { part, attribute } = group.sharedAttribute
    if (parts[part].attributes?.[attribute]?.required !== true)
      ctx.addIssue({ code: 'custom', path: ['group', 'sharedAttribute', 'attribute'], message: 'The part must require the shared attribute' })
  }

  // An item includes the repeated siblings and their direct or nested children.
  const items = new Map()
  for (const [parent, rule] of Object.entries(structure)) {
    if (!rule.repeat) continue
    const pending = [...rule.repeat]
    while (pending.length) {
      const member = pending.pop()
      if (items.get(member) === parent) continue
      items.set(member, parent)
      for (const child of structure[member]?.children ?? []) pending.push(child.part)
    }
  }
  for (const [owner, binding] of Object.entries(parts)) {
    const scope = items.has(owner) ? 'item' : 'component'
    for (const [key, rule] of Object.entries(binding.attributes ?? {})) {
      if (!rule.references) continue
      const path = ['parts', owner, 'attributes', key]
      for (const ref of [rule.references].flat()) {
        const target = ref.slice(0, -3)
        if (!Object.hasOwn(parts, target))
          ctx.addIssue({ code: 'custom', path, message: 'Unknown reference target: ' + ref })
        else if (rule.scope !== scope || items.get(owner) !== items.get(target))
          ctx.addIssue({ code: 'custom', path, message: 'Reference outside its ' + rule.scope + ' scope' })
        else if (parts[target].attributes?.id?.required !== true)
          ctx.addIssue({ code: 'custom', path: ['parts', target, 'attributes', 'id'], message: 'Reference target must require an ID' })
      }
    }
  }
}

function checkImplementations({ implementation, parts, options }, web, ctx) {
  const declared = web.filter(row => row.package === implementation).map(row => row.componentName)
  for (const [part, binding] of Object.entries(parts)) {
    if (!binding.implementations) continue
    for (const key of Object.keys(binding.implementations))
      if (!declared.includes(key))
        ctx.addIssue({ code: 'custom', path: ['parts', part, 'implementations', key], message: 'Undeclared web implementation' })
    if (!Object.values(options).some(option => option.part === part && option.implementations))
      ctx.addIssue({ code: 'custom', path: ['parts', part, 'implementations'], message: 'Missing option mapping' })
  }
  for (const [key, option] of Object.entries(options)) {
    if (!option.implementations) continue
    const bindings = Object.keys(parts[option.part].implementations ?? {})
    const choices = new Set(Object.values(option.implementations))
    if (choices.size !== 2 || bindings.length !== choices.size || !bindings.every(key => choices.has(key)))
      ctx.addIssue({ code: 'custom', path: ['options', key, 'implementations'], message: 'Map both values to distinct implementations of the bound part' })
  }
}

export function htmlExtensions({ anatomy = [], implementations = [], options = {}, states = [] }) {
  const web = implementations.filter(row => row.platform === 'web')
  const names = anatomy.map(entry => entry.name)
  const part = z.enum(names)
  const parents = anatomy.filter(entry => entry.contains?.length)
  const nested = new Set(parents.flatMap(entry => entry.contains))
  const topLevel = z.enum(names.filter(key => !nested.has(key)))
  const html = z.strictObject({
    implementation: z.enum(web.map(row => row.package)),
    root: z.strictObject({ selector, elements: elements.optional(), children: children(topLevel) }).optional(),
    group: element.extend({
      legend: element,
      sharedAttribute: z.strictObject({ part, attribute: name }),
    }).optional(),
    parts: z.record(part, partBinding(part, z.enum(states.map(state => state.name)))),
    structure: z.strictObject(Object.fromEntries(parents.map(({ name, contains }) => [name, structureRule(contains, names)]))),
    options: z.strictObject(Object.fromEntries(Object.entries(options).map(([key, option]) => [key, optionBinding(option, part)]))),
  }).superRefine(checkReferences).superRefine((binding, ctx) => checkImplementations(binding, web, ctx))

  return z.strictObject({ 'com.uswds-mcp.html': html })
}
