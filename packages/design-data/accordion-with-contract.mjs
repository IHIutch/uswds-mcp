import declaration from './components/accordion.json' with { type: 'json' }
import { htmlExtensions } from './scripts/html-binding.mjs'
import legacy from './accordion-contract.json' with { type: 'json' }
import pkg from './package.json' with { type: 'json' }

// Keep v1 rule paths and markup options stable while the plain declaration describes visual parts.
export const contractPart = name => name === 'container' ? 'root' : name
export function contractOption(name) {
  if (name === 'isMultiselectable') return 'allowMultiple'
  if (name === 'isBordered') return 'bordered'
  return name
}

// Project the declaration into the existing validate_component format. Keep
// descriptions, evidence and diagnostic details in the legacy contract.
const extensions = htmlExtensions(declaration).parse(declaration.$extensions)
const { parts: bindings, structure, options } = extensions['com.uswds-mcp.html']
const { parts: annotations, ...details } = legacy.core
const positions = { root: { required: true } }
const following = new Map()
for (const [owner, rule] of Object.entries(structure)) {
  const parent = contractPart(owner)
  if (rule.min > 1) throw new Error('v1 cannot express this repeat minimum')
  for (const [index, member] of (rule.repeat ?? []).entries()) {
    following.set(contractPart(member), rule.repeat[index + 1])
    positions[contractPart(member)] = { parent, required: rule.min > 0, multiple: true }
  }
  for (const { part, min, max } of rule.children ?? []) {
    if (min > 1 || max > 1) throw new Error('v1 cannot express this child cardinality')
    positions[contractPart(part)] = { parent, multiple: max !== 1, required: min > 0 }
  }
}

const parts = {}
for (const [key, { attributes, ...binding }] of Object.entries(bindings)) {
  const name = contractPart(key)
  const { attributes: notes, ...metadata } = annotations[name] ?? {}
  const part = { ...binding, ...positions[name], ...metadata }
  parts[name] = part
  if (!attributes) continue
  part.attributes = {}
  for (const [attr, { scope, ...rule }] of Object.entries(attributes)) {
    if (scope === 'item') {
      // The v1 pairing rule can only target the sibling following the parent.
      const next = following.get(part.parent)
      if (!next || rule.references !== next + '.id') throw new Error('Unsupported v1 pairing for ' + attr)
      rule.pairedAfterParent = true
    }
    part.attributes[attr] = { ...rule, ...notes?.[attr] }
  }
}

// These are public v1 variant names.
const variants = {}
function variant(name, key, value = true) {
  const { part, classes, type, ...binding } = options[key]
  const target = contractPart(part)
  if (type === 'presence') {
    parts[target].attributes ??= {}
    parts[target].attributes[binding.attribute] = { type }
  }
  variants[name] = { option: contractOption(key), value, part: target, ...(classes ? { class: classes[value] } : binding) }
}
variant('bordered', 'isBordered')
variant('multiselectable', 'isMultiselectable')
variant('iconStart', 'iconPosition', 'start')
variant('iconEnd', 'iconPosition', 'end')

const contract = { ...legacy, core: { parts, variants, ...details } }

export default {
  ...declaration,
  $id: `pkg:npm/${pkg.name}@${pkg.version}#accordion-with-contract.mjs`,
  options: Object.fromEntries(Object.entries(declaration.options).map(([name, option]) => [contractOption(name), option])),
  anatomy: declaration.anatomy.map(({ presentWhen, ...part }) => {
    const name = contractPart(part.name)
    // Collapsed content is hidden, but its panel must still exist in the markup.
    return { ...part, name, required: contract.core.parts[name].required }
  }),
  // Preserve the original disclosure triggers in the extended export only.
  states: declaration.states.map(({ name, ...state }) => ({ name, trigger: 'interaction', ...state })),
  $extensions: { 'com.uswds-mcp': contract },
}
