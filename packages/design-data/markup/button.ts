import { defineComponent } from '#markup/define-component'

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
        type: { on: ['button'], required: true, impact: 'A button in a form may submit it unexpectedly.', values: ['button', 'submit', 'reset'] },
        disabled: { on: ['button'], type: 'presence' },
        href: { on: ['a'], required: true, evidence: 'links', impact: 'Keyboard users may skip this link and cannot follow it.', description: 'Provide the link destination.' },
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
    'Tab to each enabled control. Expect visible focus. Activate a native button with Enter and Space or a link with Enter. Each activation should perform the intended action once.',
    'Try disabled controls with keyboard and pointer. Neither should activate the action. aria-disabled alone does not prevent activation.',
    'With a screen reader, navigate to the control. Expect its name to match the visible action and its role to match the intended behavior.',
  ],
})
