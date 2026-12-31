import { defineComponent } from '#markup/define-component'

export const textInput = defineComponent({
  name: 'text-input',
  title: 'Text input',
  package: 'usa-input',
  description: 'Collect a single line of text with a label and optional hint or error.',
  parts: {
    root: {
      selector: '.usa-input',
      required: true,
      elements: ['input'],
      attributes: {
        id: {
          required: true, unique: true, labelledBy: 'label',
          // USWDS usa-search.twig labels the search field with a visually hidden label.
          alternativeLabel: { inputType: 'search', class: 'usa-sr-only' },
        },
        'aria-describedby': {
          type: 'idrefs',
          requiredTarget: { whenClass: 'usa-input--error', part: 'error' },
          description: 'List the hint and error IDs separated by spaces.',
        },
        disabled: { type: 'presence' },
        'aria-disabled': { values: ['true', 'false'] },
      },
    },
    label: { selector: '.usa-label', external: true, elements: ['label'], description: 'Set the label’s for attribute to the input ID. Search fields also accept a label with .usa-sr-only.' },
    hint: { selector: '.usa-hint', external: true, description: 'Reference its ID from aria-describedby.' },
    error: { selector: '.usa-error-message', external: true, description: 'Describe how to correct the error.' },
  },
  variants: {
    error: { part: 'root', class: 'usa-input--error', sharedWith: '.usa-textarea' },
    success: { part: 'root', class: 'usa-input--success', sharedWith: '.usa-textarea' },
  },
  javascript: { required: false },
  setup: ['When reusing this example, update the input ID and matching for attribute together. Set the field name and update any description IDs and references.'],
  review: [
    'Activate the label and type into the field. Focus should be visible on the matching input. Confirm the intended input type, autocomplete and submitted name.',
    'With a screen reader, focus the field and cause a validation error. Expect the label, relevant instructions and error to be available. After correction the stale error should clear.',
    'Try editing disabled fields. Values should stay unchanged. aria-disabled alone does not block editing.',
  ],
})
