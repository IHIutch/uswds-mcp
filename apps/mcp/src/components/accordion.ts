import declaration from 'uswds-design-data/accordion-with-contract'
import { defineComponent, type ComponentSpec } from './define-component.ts'

const { name, displayName, description, implementations } = declaration
const { options, anatomy, slots, states, accessibility, documentBlocks } = declaration
const { core, checks, items, scenarios } = declaration.$extensions['com.uswds-mcp']

const implementation = implementations.find(row => row.package === '@uswds/uswds')
if (!implementation) throw new Error('Missing Core accordion implementation')

type AccordionSpec = ComponentSpec<keyof typeof core.parts>

// Existing API callers use one-based panel numbers. Collapse equivalent keyboard and click steps.
function activationCases() {
  const number = (id: string) => items.indexOf(id) + 1
  const cases = new Map<string, { allowMultiple: boolean, before: number[], activate: number, after: number[] }>()
  for (const { given, steps } of scenarios) {
    let before = given.open.map(number)
    for (const step of steps) {
      const after = step.expectOpen.map(number)
      const allowMultiple = given.allowMultiple ?? options.allowMultiple.default
      const row = { allowMultiple, before, activate: number(step.target), after }
      cases.set(JSON.stringify(row), row)
      before = after
    }
  }
  return [...cases.values()]
}

export const accordion = {
  ...defineComponent({
    name, title: displayName, description, package: implementation.componentName,
    ...core,
    // The build validates the shared JSON contract before bundling it.
    parts: core.parts as AccordionSpec['parts'],
    variants: core.variants as AccordionSpec['variants'],
    review: [
      'Review the template locally. Flag issues you can see in source and identify which checks need rendered HTML or a browser.',
      'For PHP loops, combine a page-unique accordion prefix with a unique row key. Escape the same ID for both attributes. Check two instances on one page for collisions.',
      'Flag missing targets, duplicate IDs and booleans output as 1 or an empty string. Check each control against the rendered document.',
      'Check that the page loads the USWDS styles and scripts. Use get_example for markup and asset paths.',
      'Tab to each trigger. Focus should be visible. Press Enter and Space in turn. The corresponding panel should open and close, with hidden and aria-expanded matching its visibility.',
      'Open two panels in one accordion. The first should close unless data-allow-multiple is present. A separate accordion should keep its state.',
      'With a screen reader, toggle a panel. Expect the trigger name and expanded or collapsed state. Collapsed content should be skipped.',
    ],
  }),
  options, anatomy, slots, states, accessibility, documentBlocks, activation: activationCases(), checks,
}
