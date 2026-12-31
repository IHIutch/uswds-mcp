import declaration from './components/accordion.json' with { type: 'json' }
import contract from './accordion-contract.json' with { type: 'json' }
import pkg from './package.json' with { type: 'json' }
import { accordion } from './markup/accordion.ts'

const { parts, variants, javascript, behavior, setup, styling } = accordion
const core = { parts, variants, ...contract.core, javascript, behavior, setup, styling }

// Keep v1 rule paths and markup options stable while the plain declaration describes visual parts.
export const contractPart = name => name === 'container' ? 'root' : name
export function contractOption(name) {
  if (name === 'isMultiselectable') return 'allowMultiple'
  if (name === 'isBordered') return 'bordered'
  return name
}

export default {
  ...declaration,
  $id: `pkg:npm/${pkg.name}@${pkg.version}#accordion-with-contract.mjs`,
  options: Object.fromEntries(Object.entries(declaration.options).map(([name, option]) => [contractOption(name), option])),
  anatomy: declaration.anatomy.map(({ presentWhen, ...part }) => {
    const name = contractPart(part.name)
    // Collapsed content is hidden, but its panel must still exist in the markup.
    return { ...part, name, required: core.parts[name].required }
  }),
  // Preserve the original disclosure triggers in the extended export only.
  states: declaration.states.map(({ name, ...state }) => ({ name, trigger: 'interaction', ...state })),
  $extensions: { 'com.uswds-mcp': { ...contract, core } },
}
