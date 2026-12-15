import { defineComponent } from './define-component.ts'

export const modal = defineComponent({
  name: 'modal',
  title: 'Modal',
  package: 'usa-modal',
  description: 'Open a dialog from a trigger and return focus when it closes.',
  parts: {
    root: {
      selector: '.usa-modal', required: true,
      attributes: {
        id: { required: true, unique: true },
        'aria-labelledby': { required: true, references: 'heading.id', description: 'Reference the heading ID in this dialog.' },
        'aria-describedby': { required: true, type: 'idrefs', description: 'Reference the description by ID.' },
        'data-force-action': { type: 'presence' },
      },
    },
    trigger: {
      selector: '[data-open-modal]', required: true, multiple: true, elements: ['a', 'button'],
      attributes: {
        'aria-controls': { required: true, references: 'root.id', evidence: 'behavior', impact: 'The opener may not activate the intended dialog.', description: 'Reference the modal ID without #.' },
        href: {
          on: ['a'], required: true,
          impact: 'A keyboard user may Tab past the opener and be unable to open the dialog.',
          description: 'Set href to # followed by the dialog ID, or use a native button with type="button".',
        },
        type: { on: ['button'], required: true, value: 'button' },
      },
    },
    content: { selector: '.usa-modal__content', parent: 'root', required: true, multiple: false },
    main: { selector: '.usa-modal__main', parent: 'content', required: true, multiple: false },
    heading: {
      selector: '.usa-modal__heading', parent: 'main', required: true,
      elements: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      attributes: { id: { required: true, unique: true } },
    },
    footer: { selector: '.usa-modal__footer', parent: 'main' },
    close: { selector: '[data-close-modal]', withinRoot: true, required: true, multiple: true },
  },
  variants: {
    large: { part: 'root', class: 'usa-modal--lg' },
    forcedAction: { part: 'root', attribute: 'data-force-action' },
  },
  javascript: { required: true },
  behavior: {
    initialization: 'USWDS transfers the ID and ARIA references to a dialog wrapper. Validate the HTML before initialization.',
    dismissal: 'Escape closes a standard dialog. With data-force-action, provide an explicit action to dismiss it.',
    focus: 'Focus enters the dialog on open and returns to the activating trigger on close.',
  },
  setup: ['Pair each data-open-modal trigger with a unique modal ID using aria-controls. Update heading and description IDs together.'],
  review: [
    'Open the dialog from each trigger using Enter. Expect focus inside the visible dialog. Tab and Shift+Tab should cycle within it, with a visible focus indicator.',
    'Press Escape in a standard dialog. It should close and focus should return to the actual opener. Repeat from a second trigger when available.',
    'For data-force-action, press Escape. The dialog should remain open. Choose an explicit action and confirm the intended outcome and focus destination.',
    'With a screen reader, open the dialog. Expect its name and description, followed by content in logical order. Background controls should be unavailable until dismissal.',
  ],
})
