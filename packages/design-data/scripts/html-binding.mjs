import { z } from 'zod'

const className = z.string().regex(/^[a-z][a-z0-9_-]*$/)
const selector = z.string().regex(/^(?:\.[a-z][a-z0-9_-]*|\[[a-z][a-z0-9-]*\])$/)
const name = z.string().regex(/^[a-z][a-z0-9-]*$/)
const attributeRule = z.strictObject({
  required: z.boolean(),
  on: z.array(name).min(1).optional(),
})
const attribute = z.union([
  attributeRule,
  attributeRule.extend({ value: z.string() }),
  attributeRule.extend({ values: z.array(z.string()).min(1) }),
  attributeRule.extend({ references: z.string().endsWith('.id'), scope: z.enum(['item', 'component']), prefix: z.literal('#').optional() }),
  attributeRule.extend({ type: z.literal('idrefs'), scope: z.literal('document') }),
])
const partBinding = z.strictObject({
  selector,
  composedBy: selector.optional(),
  elements: z.array(name).min(1).optional(),
  attributes: z.record(name, attribute).optional(),
})
const min = z.int().nonnegative()
const cardinality = { min, max: z.int().positive().optional() }
function validRange({ min, max }) {
  return max === undefined || min <= max
}
const element = partBinding.extend(cardinality).refine(validRange, 'Invalid cardinality')

function optionBinding(option, part) {
  if (option.type === 'boolean') return z.union([
    z.strictObject({ part, class: className, when: z.boolean().optional() }),
    z.strictObject({ part, attribute: name, type: z.literal('presence') }),
    z.strictObject({ part, type: z.literal('presence') }),
  ])
  if (option.type !== 'string' || !option.values?.length) return z.never()
  const classes = Object.fromEntries(option.values.map(({ value }) =>
    [value, value === option.default ? className.nullable() : className]))
  return z.strictObject({ part, classes: z.strictObject(classes) })
}

// A wrapper can group some siblings (Modal main) or repeat around a control (footer actions).
function* children(rule) {
  for (const [i, child] of (rule?.children ?? []).entries()) {
    if (child.wrapper) {
      for (const [j, entry] of child.children.entries()) yield [entry, ['children', i, 'children', j]]
    } else yield [child, ['children', i]]
  }
}

function structureRule(contains, names) {
  const part = z.enum(contains.filter(key => names.includes(key)))
  const child = contains.length
    ? z.strictObject({ part, ...cardinality }).refine(validRange, 'Invalid cardinality')
    : element
  const group = z.strictObject({ wrapper: selector, ...cardinality, children: z.array(child).min(1) })
    .refine(validRange, 'Invalid cardinality')
  return z.union([
    z.strictObject({ repeat: z.array(part).min(1), min }),
    z.strictObject({ wrapper: selector.optional(), children: z.array(z.union([child, group])).min(1) }),
  ]).refine(rule => {
    const keys = rule.repeat ?? Array.from(children(rule), ([entry]) => entry.part ?? entry.selector)
    return new Set(keys).size === keys.length
  }, 'Duplicate child binding')
}

function checkAuthoredParts({ root, parts, structure, options }, anatomy, ctx) {
  const optional = new Set()
  function requireElement(part, path) {
    if (parts[part] === null)
      ctx.addIssue({ code: 'custom', path, message: 'This part has no authored HTML element' })
  }
  if (root !== undefined) requireElement(root, ['root'])
  for (const { name: parent, contains = [] } of anatomy) {
    const rule = structure[parent]
    if (!rule) {
      if (contains.some(child => parts[child] !== null))
        ctx.addIssue({ code: 'custom', path: ['structure', parent], message: 'Missing structure for authored children' })
      continue
    }
    requireElement(parent, ['structure', parent])
    rule.repeat?.forEach((part, i) => requireElement(part, ['structure', parent, 'repeat', i]))
    for (const [{ part, min }, path] of children(rule)) {
      if (!part) continue
      requireElement(part, ['structure', parent, ...path, 'part'])
      if (min === 0) optional.add(part)
    }
  }
  for (const [key, option] of Object.entries(options)) {
    const path = ['options', key, 'part']
    requireElement(option.part, path)
    if (option.type !== 'presence' || option.attribute) continue
    const part = anatomy.find(entry => entry.name === option.part)
    if (!optional.has(option.part) || part.presentWhen?.options?.[key] !== true)
      ctx.addIssue({ code: 'custom', path, message: 'Part presence requires an optional child shown when this option is true' })
  }
}

function requiredOnAllElements(binding, rule) {
  return rule?.required && (!rule.on || binding.elements?.every(element => rule.on.includes(element)))
}

// An item includes the repeated siblings and their direct or nested children.
function checkReferences({ root, parts, structure, external = {} }, ctx) {
  const items = new Map()
  for (const [parent, rule] of Object.entries(structure)) {
    if (!rule.repeat) continue
    const pending = [...rule.repeat]
    while (pending.length) {
      const member = pending.pop()
      if (items.get(member) === parent) continue
      items.set(member, parent)
      for (const [{ part }] of children(structure[member])) if (part) pending.push(part)
    }
  }
  function checkAttributes(binding, owner, location) {
    const scope = items.has(owner) ? 'item' : 'component'
    for (const [key, rule] of Object.entries(binding.attributes ?? {})) {
      const path = [...location, 'attributes', key]
      rule.on?.forEach((element, index) => {
        if (!binding.elements?.includes(element))
          ctx.addIssue({ code: 'custom', path: [...path, 'on', index], message: 'Element must be declared on this binding' })
      })
      if (!rule.references) continue
      const target = rule.references.slice(0, -3)
      if (!Object.hasOwn(parts, target))
        ctx.addIssue({ code: 'custom', path, message: 'Unknown reference target: ' + rule.references })
      else if (owner === undefined && target !== root)
        ctx.addIssue({ code: 'custom', path, message: 'External controls must reference the HTML root' })
      else if (rule.scope !== scope || items.get(owner) !== items.get(target))
        ctx.addIssue({ code: 'custom', path, message: 'Reference outside its ' + rule.scope + ' scope' })
      else if (!requiredOnAllElements(parts[target], parts[target]?.attributes?.id))
        ctx.addIssue({ code: 'custom', path: ['parts', target, 'attributes', 'id'], message: 'Reference target must require an ID' })
    }
  }
  for (const [owner, binding] of Object.entries(parts))
    if (binding) checkAttributes(binding, owner, ['parts', owner])
  for (const [owner, rule] of Object.entries(structure)) {
    for (const [child, path] of children(rule))
      if (child.selector) checkAttributes(child, owner, ['structure', owner, ...path])
  }
  for (const [key, binding] of Object.entries(external)) {
    checkAttributes(binding, undefined, ['external', key])
    if (!Object.values(binding.attributes ?? {}).some(rule => rule.references && requiredOnAllElements(binding, rule)))
      ctx.addIssue({ code: 'custom', path: ['external', key, 'attributes'], message: 'Require a root reference on every external control' })
  }
}

export function htmlExtensions({ anatomy = [], implementations = [], options = {} }) {
  const names = anatomy.map(entry => entry.name)
  const part = z.enum(names)
  const nested = new Set(anatomy.flatMap(entry => entry.contains ?? []))
  const topLevel = z.enum(names.filter(key => !nested.has(key)))
  const html = z.strictObject({
    implementation: z.enum(implementations.filter(row => row.platform === 'web').map(row => row.package)),
    root: topLevel.optional(),
    // Every anatomy part needs a key. Use null when there is no authored HTML
    // element, as in Alert's "icon": null. CSS draws it with ::before.
    // Optional elements still get a binding, even when absent from a given instance.
    parts: z.record(part, partBinding.nullable()),
    external: z.record(name, element).optional(),
    // Omit a parent's structure only when all its children have null bindings,
    // as with the Checkbox control's checkmark and dash.
    structure: z.strictObject(Object.fromEntries(anatomy.map(({ name, contains = [] }) => [name, structureRule(contains, names).optional()]))),
    options: z.strictObject(Object.fromEntries(Object.entries(options).map(([key, option]) => [key, optionBinding(option, part)]))),
  }).superRefine((binding, ctx) => checkAuthoredParts(binding, anatomy, ctx)).superRefine(checkReferences)

  return z.strictObject({ 'com.uswds-mcp.html': html })
}
