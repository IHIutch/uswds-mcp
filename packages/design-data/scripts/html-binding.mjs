import { z } from 'zod'

const className = z.string().regex(/^[a-z][a-z0-9_-]*$/)
const selector = z.string().regex(/^\.[a-z][a-z0-9_-]*$/)
const name = z.string().regex(/^[a-z][a-z0-9-]*$/)
const required = z.boolean()
const attribute = z.union([
  z.strictObject({ required }),
  z.strictObject({ required, value: z.string() }),
  z.strictObject({ required, values: z.array(z.string()).min(1) }),
  z.strictObject({ required, references: z.string().endsWith('.id'), scope: z.literal('item') }),
])
const partBinding = z.strictObject({
  selector,
  composedBy: selector.optional(),
  elements: z.array(name).min(1).optional(),
  attributes: z.record(name, attribute).optional(),
})

function optionBinding(option, part) {
  if (option.type === 'boolean') return z.union([
    z.strictObject({ part, class: className, when: z.boolean().optional() }),
    z.strictObject({ part, attribute: name, type: z.literal('presence') }),
  ])
  if (option.type !== 'string' || !option.values?.length) return z.never()
  const classes = Object.fromEntries(option.values.map(({ value }) =>
    [value, value === option.default ? className.nullable() : className]))
  return z.strictObject({ part, classes: z.strictObject(classes) })
}

function structureRule(contains, names) {
  const part = z.enum(contains.filter(key => names.includes(key)))
  const min = z.int().nonnegative()
  const child = z.strictObject({ part, min, max: z.int().positive().optional() })
    .refine(rule => rule.max === undefined || rule.min <= rule.max, 'Invalid cardinality')
  return z.union([
    z.strictObject({ repeat: z.array(part).min(1), min }),
    z.strictObject({ wrapper: selector.optional(), children: z.array(child).min(1) }),
  ]).refine(rule => {
    const keys = rule.repeat ?? rule.children.map(entry => entry.part)
    return new Set(keys).size === keys.length
  }, 'Duplicate child binding')
}

function checkAuthoredParts({ root, parts, structure, options }, ctx) {
  function requireElement(part, path) {
    if (parts[part] === null)
      ctx.addIssue({ code: 'custom', path, message: 'This part has no authored HTML element' })
  }
  if (root !== undefined) requireElement(root, ['root'])
  for (const [parent, rule] of Object.entries(structure)) {
    requireElement(parent, ['structure', parent])
    rule.repeat?.forEach((part, i) => requireElement(part, ['structure', parent, 'repeat', i]))
    rule.children?.forEach(({ part }, i) => requireElement(part, ['structure', parent, 'children', i, 'part']))
  }
  for (const [key, option] of Object.entries(options)) requireElement(option.part, ['options', key, 'part'])
}

// An item includes the repeated siblings and their direct or nested children.
function checkReferences({ parts, structure }, ctx) {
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
    for (const [key, rule] of Object.entries(binding?.attributes ?? {})) {
      if (!rule.references) continue
      const target = rule.references.slice(0, -3)
      const path = ['parts', owner, 'attributes', key]
      if (!items.has(owner) || items.get(owner) !== items.get(target))
        ctx.addIssue({ code: 'custom', path, message: 'Reference must stay within a repeating group' })
      else if (!parts[target]?.attributes?.id?.required)
        ctx.addIssue({ code: 'custom', path: ['parts', target, 'attributes', 'id'], message: 'Reference target must require an ID' })
    }
  }
}

export function htmlExtensions({ anatomy = [], implementations = [], options = {} }) {
  const names = anatomy.map(entry => entry.name)
  const part = z.enum(names)
  const parents = anatomy.filter(entry => entry.contains?.length)
  const nested = new Set(parents.flatMap(entry => entry.contains))
  const topLevel = z.enum(names.filter(key => !nested.has(key)))
  const html = z.strictObject({
    implementation: z.enum(implementations.filter(row => row.platform === 'web').map(row => row.package)),
    root: topLevel.optional(),
    // Every anatomy part needs a key. Use null when there is no authored HTML
    // element, as in Alert's "icon": null. CSS draws it with ::before.
    // Optional elements still get a binding, even when absent from a given instance.
    parts: z.record(part, partBinding.nullable()),
    structure: z.strictObject(Object.fromEntries(parents.map(({ name, contains }) => [name, structureRule(contains, names)]))),
    options: z.strictObject(Object.fromEntries(Object.entries(options).map(([key, option]) => [key, optionBinding(option, part)]))),
  }).superRefine(checkAuthoredParts).superRefine(checkReferences)

  return z.strictObject({ 'com.uswds-mcp.html': html })
}
