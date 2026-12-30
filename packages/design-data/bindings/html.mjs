import { Validator } from '@cfworker/json-schema'
import schema from './html.schema.json' with { type: 'json' }

const validator = new Validator(schema, '7', false)

// The current validator supports one repeating sibling pair, with a single
// control inside its first member. Reject structures we cannot enforce.
export function bindHTML(component, binding, { partName, optionName, variantName }) {
  const result = validator.validate(binding)
  if (!result.valid) throw new Error(result.errors.map(e => e.instanceLocation + ' ' + e.error).join('\n'))
  if (component.name !== binding.component || !component.implementations.some(
    row => row.platform === 'web' && row.package === binding.implementation,
  )) throw new Error('Unknown HTML implementation for ' + binding.component)

  const { parts, structure, options } = structuredClone(binding)
  const root = Object.keys(structure).find(name => structure[name].repeat)
  if (!root || partName(root) !== 'root') throw new Error('Missing repeated pair')
  const [first, second] = structure[root].repeat
  const control = structure[first]?.children?.[0].part
  const names = new Set([root, first, second, control])
  if (!control || names.size !== 4 || component.anatomy.length !== names.size
    || !component.anatomy.every(({ name }) => names.has(name) && Object.hasOwn(parts, name))
    || Object.keys(parts).length !== names.size) throw new Error('HTML parts must match the declared anatomy')

  for (const name of names) {
    const part = parts[name]
    if (name !== root) {
      part.parent = partName(name === control ? first : root)
      part.multiple = name !== control
    }
    // Every item needs its target in the DOM, even when visually collapsed.
    part.required = true
    if (part.attributes?.id) part.attributes.id.unique = true
  }
  let paired = false
  for (const [name, part] of Object.entries(parts)) {
    for (const attribute of Object.values(part.attributes ?? {})) {
      if (attribute.scope !== 'item') continue
      if (!attribute.required || name !== control || attribute.references !== second + '.id' || !parts[second].attributes?.id?.required)
        throw new Error('Invalid item reference from ' + name)
      delete attribute.scope
      attribute.pairedAfterParent = true
      paired = true
    }
  }
  if (!paired) throw new Error('Repeated pair requires an item reference')

  const variants = bindOptions(component.options, options, parts, { partName, optionName, variantName })
  return { parts: Object.fromEntries(Object.entries(parts).map(([name, part]) => [partName(name), part])), variants }
}

function bindOptions(declarations, options, parts, { partName, optionName, variantName }) {
  const variants = {}
  for (const [name, binding] of Object.entries(options)) {
    const option = declarations[name]
    if (!Object.hasOwn(declarations, name) || !Object.hasOwn(parts, binding.part))
      throw new Error('Unknown HTML option or part for ' + name)
    const boolean = option.type === 'boolean'
    const values = boolean ? [true] : option.values?.map(entry => entry.value)
    if (!values || boolean === Boolean(binding.classes))
      throw new Error('Invalid HTML option mapping for ' + name)
    if (binding.classes && Object.keys(binding.classes).length !== values.length)
      throw new Error('Incomplete class mapping for ' + name)
    if (binding.attribute) {
      const attributes = parts[binding.part].attributes ??= {}
      attributes[binding.attribute] = { type: binding.type }
    }
    for (const value of values) {
      const key = variantName(name, value)
      const mapped = binding.attribute ? { attribute: binding.attribute } : { class: binding.class ?? binding.classes[value] }
      if (!key || Object.hasOwn(variants, key) || (!mapped.class && !mapped.attribute)) throw new Error('Missing HTML variant for ' + name)
      variants[key] = { option: optionName(name), value, part: partName(binding.part), ...mapped }
    }
  }
  if (Object.keys(options).length !== Object.keys(declarations).length) throw new Error('Missing HTML option')
  return variants
}
