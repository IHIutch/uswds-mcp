import { z } from 'zod'

const className = z.string().regex(/^[a-z][a-z0-9_-]*$/)
const selector = z.string().regex(/^\.[a-z][a-z0-9_-]*$/)
const name = z.string().regex(/^[a-z][a-z0-9-]*$/)
const attributeRule = z.strictObject({
  required: z.boolean(),
  on: z.array(name).min(1).optional(),
})
const attribute = z.union([
  attributeRule,
  attributeRule.extend({ value: z.string() }),
  attributeRule.extend({ values: z.array(z.string()).min(1) }),
  attributeRule.extend({ references: z.string().endsWith('.id'), scope: z.literal('item') }),
])
const elementBinding = z.strictObject({
  text: z.undefined().optional(),
  selector,
  composedBy: selector.optional(),
  elements: z.array(name).min(1).optional(),
  attributes: z.record(name, attribute).optional(),
})
const partBinding = z.discriminatedUnion('text', [elementBinding, z.strictObject({ text: z.literal(true) })])

function optionBinding(option, part) {
  if (option.type === 'boolean') return z.union([
    z.strictObject({ part, class: className }),
    z.strictObject({ part, attribute: name, type: z.literal('presence') }),
  ])
  if (option.type !== 'string' || !option.values?.length) return z.never()
  const values = z.enum(option.values.map(entry => entry.value))
  return z.strictObject({ part, classes: z.record(values, className) })
}

function structureRule(contains, names) {
  const part = z.enum(contains.filter(key => names.includes(key)))
  const min = z.int().nonnegative()
  const child = z.strictObject({ part, min, max: z.int().positive().optional() })
    .refine(rule => rule.max === undefined || rule.min <= rule.max, 'Invalid cardinality')
  return z.union([
    z.strictObject({ repeat: z.array(part).min(1), min }),
    z.strictObject({ children: z.array(child).min(1) }),
  ]).refine(rule => {
    const keys = rule.repeat ?? rule.children.map(entry => entry.part)
    return new Set(keys).size === keys.length
  }, 'Duplicate child binding')
}

function requiresId({ attributes, elements }) {
  const id = attributes?.id
  return id?.required && (!id.on || elements?.every(element => id.on.includes(element)))
}

function checkReferences({ parts, structure, options }, ctx) {
  for (const [key, option] of Object.entries(options)) {
    if (parts[option.part].text)
      ctx.addIssue({ code: 'custom', path: ['options', key, 'part'], message: 'Options must bind to an element' })
  }

  // An item includes the repeated siblings and their direct or nested children.
  const items = new Map()
  for (const [parent, rule] of Object.entries(structure)) {
    if (parts[parent].text)
      ctx.addIssue({ code: 'custom', path: ['parts', parent], message: 'Text cannot contain children' })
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
    for (const [key, rule] of Object.entries(binding.attributes ?? {})) {
      const path = ['parts', owner, 'attributes', key]
      rule.on?.forEach((element, index) => {
        if (!binding.elements?.includes(element))
          ctx.addIssue({ code: 'custom', path: [...path, 'on', index], message: 'Element must be declared on this part' })
      })
      if (!rule.references) continue
      const target = rule.references.slice(0, -3)
      if (!items.has(owner) || items.get(owner) !== items.get(target))
        ctx.addIssue({ code: 'custom', path, message: 'Reference must stay within a repeating group' })
      else if (!requiresId(parts[target]))
        ctx.addIssue({ code: 'custom', path: ['parts', target, 'attributes', 'id'], message: 'Reference target must require an ID on every element' })
    }
  }
}

export function htmlExtensions({ anatomy = [], implementations = [], options = {} }) {
  const names = anatomy.map(entry => entry.name)
  const part = z.enum(names)
  const parents = anatomy.filter(entry => entry.contains?.length)
  const html = z.strictObject({
    implementation: z.enum(implementations.filter(row => row.platform === 'web').map(row => row.package)),
    parts: z.record(part, partBinding),
    structure: z.strictObject(Object.fromEntries(parents.map(({ name, contains }) => [name, structureRule(contains, names)]))),
    options: z.strictObject(Object.fromEntries(Object.entries(options).map(([key, option]) => [key, optionBinding(option, part)]))),
  }).superRefine(checkReferences)

  return z.strictObject({ 'com.uswds-mcp.html': html })
}
