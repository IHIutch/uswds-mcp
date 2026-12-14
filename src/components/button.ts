import { defineComponent } from './define-component.ts'

export const button = defineComponent({
  name: 'button',
  title: 'Button',
  package: 'usa-button',
  description: 'Trigger an action or style a navigation link as a button.',
  parts: {
    root: {
      selector: '.usa-button',
      required: true,
      elements: ['button', 'a'],
      attributes: {
        type: { on: ['button'], required: true, values: ['button', 'submit', 'reset'] },
        disabled: { on: ['button'], type: 'presence' },
        href: { on: ['a'], required: true, description: 'Provide the link destination.' },
        'aria-disabled': { values: ['true', 'false'] },
      },
    },
  },
  variants: {
    secondary: { part: 'root', class: 'usa-button--secondary' },
    base: { part: 'root', class: 'usa-button--base' },
    accentCool: { part: 'root', class: 'usa-button--accent-cool' },
    accentWarm: { part: 'root', class: 'usa-button--accent-warm' },
    outline: { part: 'root', class: 'usa-button--outline' },
    inverse: { part: 'root', class: 'usa-button--inverse', description: 'Pair with outline on a dark background.' },
    big: { part: 'root', class: 'usa-button--big' },
    unstyled: { part: 'root', class: 'usa-button--unstyled' },
  },
  javascript: { required: false },
  behavior: { keyboard: 'USWDS JavaScript adds Space activation to links styled as buttons.' },
  setup: ['Keep only the intended state from the demo. Replace placeholder links and use a descriptive label.'],
  review: [
    'Use a button for actions and a link for navigation. Confirm the intended form submission behavior.',
    'Check the accessible name and keyboard activation. aria-disabled alone does not prevent activation.',
  ],
})
