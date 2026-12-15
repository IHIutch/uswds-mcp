import { defineComponent } from './define-component.ts'

export const banner = defineComponent({
  name: 'banner',
  title: 'Banner',
  package: 'usa-banner',
  description: 'Identify an official US government site and explain its domain and secure connection.',
  parts: {
    root: {
      selector: '.usa-banner', required: true, elements: ['section'],
      attributes: { 'aria-label': { required: true, alternative: 'aria-labelledby', description: 'Name the official site banner.' } },
    },
    accordion: { selector: '.usa-accordion', withinRoot: true, parent: 'root', required: true, multiple: false },
    header: { selector: '.usa-banner__header', parent: 'accordion', required: true, multiple: false },
    inner: { selector: '.usa-banner__inner', parent: 'header', required: true, multiple: false },
    trigger: {
      selector: '.usa-banner__button', parent: 'inner', required: true, multiple: false,
      elements: ['button'], classes: ['usa-accordion__button'],
      attributes: {
        type: { required: true, value: 'button' },
        'aria-expanded': { required: true, values: ['true', 'false'] },
        'aria-controls': { required: true, references: 'content.id', evidence: 'toggle', impact: 'The disclosure may leave the banner guidance inaccessible.', description: 'Match the guidance panel ID in this banner.' },
      },
    },
    content: {
      selector: '.usa-banner__content', parent: 'accordion', required: true, multiple: false,
      classes: ['usa-accordion__content'],
      attributes: { id: { required: true, unique: true } },
    },
  },
  variants: {},
  javascript: { required: true },
  behavior: { activation: 'USWDS initializes the banner collapsed. The button toggles aria-expanded and panel visibility.' },
  setup: ['Select the language and domain appropriate to the site. Resolve the flag and guidance image paths against dist/img.'],
  review: [
    'Confirm the site qualifies for the banner. The displayed domain, flag and language should match the intended official site and page.',
    'Tab to the disclosure and press Enter, then Space. Focus should remain visible on the button as guidance appears and disappears.',
    'With a screen reader, toggle the disclosure. Expect the button name and changed state. Decorative flag and guidance icons should stay silent.',
  ],
})
