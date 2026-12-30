import { z } from 'zod'

// The v2 binding vocabulary currently uses single class selectors, not arbitrary CSS.
const className = z.string().regex(/^[a-z][a-z0-9_-]*$/)
const selector = z.string().regex(/^\.[a-z][a-z0-9_-]*$/)
const name = z.string().regex(/^[a-z][a-z0-9-]*$/)
const required = z.boolean()
const attribute = z.union([
  z.strictObject({ required }),
  z.strictObject({ required, value: z.string() }),
  z.strictObject({ required, values: z.array(z.string()).min(1) }),
  z.strictObject({ required, references: z.string().regex(/^[a-z][a-z0-9-]*\.id$/), scope: z.literal('item') }),
])

const partBinding = z.strictObject({
  selector,
  composedBy: selector.optional(),
  elements: z.array(name).min(1).optional(),
  attributes: z.record(name, attribute).optional(),
})

function optionBinding(option, part) {
  if (option.type === 'boolean') return z.union([
    z.strictObject({ part, class: className }),
    z.strictObject({ part, attribute: name, type: z.literal('presence') }),
  ])
  if (option.type !== 'string' || !option.values?.length) return z.never()
  const values = z.enum(option.values.map(entry => entry.value))
  return z.strictObject({ part, classes: z.record(values, className) })
}

// Build the allowed names from the Adobe-validated declaration. An enum-keyed
// record requires every declared part or option value and rejects extra keys.
export function accordionExtensions(component) {
  const anatomy = new Map(component.anatomy.map(entry => [entry.name, entry.contains ?? []]))
  const part = z.enum([...anatomy.keys()])
  const packages = component.implementations.filter(row => row.platform === 'web').map(row => row.package)
  const options = Object.fromEntries(Object.entries(component.options)
    .map(([key, option]) => [key, optionBinding(option, part)]))

  const html = z.strictObject({
    implementation: z.enum(packages),
    parts: z.record(part, partBinding),
    structure: z.strictObject({
      container: z.strictObject({ repeat: z.tuple([z.literal('heading'), z.literal('content')]), min: z.literal(1) }),
      heading: z.strictObject({
        children: z.tuple([z.strictObject({ part: z.literal('trigger'), min: z.literal(1), max: z.literal(1) })]),
      }),
    }),
    options: z.strictObject(options),
  }).superRefine(({ parts, structure }, ctx) => {
    const [, panel] = structure.container.repeat
    const [child] = structure.heading.children
    for (const [owner, rule] of Object.entries(structure)) {
      const children = rule.repeat ?? rule.children.map(entry => entry.part)
      for (const name of children) {
        if (!anatomy.has(name) || !anatomy.get(owner)?.includes(name))
          ctx.addIssue({ code: 'custom', path: ['structure', owner], message: owner + ' must contain ' + name + ' in the declared anatomy' })
      }
    }
    for (const [owner, binding] of Object.entries(parts)) {
      for (const [key, rule] of Object.entries(binding.attributes ?? {})) {
        if (rule.references && (owner !== child.part || key !== 'aria-controls'))
          ctx.addIssue({ code: 'custom', path: ['parts', owner, 'attributes', key], message: 'Unexpected item reference' })
      }
    }
    const controls = parts[child.part]?.attributes?.['aria-controls']
    if (!controls?.required || controls.references !== panel + '.id') {
      ctx.addIssue({
        code: 'custom', path: ['parts', child.part, 'attributes', 'aria-controls'],
        message: 'Each trigger must reference its own panel ID',
      })
    }
    if (!parts[panel]?.attributes?.id?.required) {
      ctx.addIssue({
        code: 'custom', path: ['parts', panel, 'attributes', 'id'],
        message: 'The referenced panel must require an ID',
      })
    }
  })

  return z.strictObject({ 'com.uswds-mcp.html': html })
}
