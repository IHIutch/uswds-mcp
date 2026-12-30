import declaration from './components/accordion.json' with { type: 'json' }
import { bindHTML } from './bindings/html.mjs'
import binding from './bindings/html/accordion.json' with { type: 'json' }
import legacy from './accordion-contract.json' with { type: 'json' }
import pkg from './package.json' with { type: 'json' }

// Keep v1 rule paths and markup options stable while the plain declaration describes visual parts.
export const contractPart = name => name === 'container' ? 'root' : name
export function contractOption(name) {
  if (name === 'isMultiselectable') return 'allowMultiple'
  if (name === 'isBordered') return 'bordered'
  return name
}

export const bindAccordion = input => bindHTML(declaration, input, {
  partName: contractPart,
  optionName: contractOption,
  variantName: (name, value) => ({
    isBordered: 'bordered',
    isMultiselectable: 'multiselectable',
    iconPosition: { start: 'iconStart', end: 'iconEnd' }[value],
  })[name],
})
const html = bindAccordion(binding)
const { root, trigger, heading, content } = html.parts
const contract = {
  ...legacy,
  core: { ...legacy.core, ...html },
  mappings: {
    uswds: {
      ...legacy.mappings.uswds,
      parts: {
        root: root.selector,
        item: 'Heading and panel siblings',
        trigger: trigger.selector,
        heading: heading.selector,
        content: content.selector,
      },
    },
  },
}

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
