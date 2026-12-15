import { defineComponent } from './define-component.ts'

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
        id: { required: true, unique: true, labelledBy: 'label' },
        'aria-describedby': {
          type: 'idrefs',
          requiredTarget: { whenClass: 'usa-input--error', part: 'error' },
          description: 'List the hint and error IDs separated by spaces.',
        },
        disabled: { type: 'presence' },
        'aria-disabled': { values: ['true', 'false'] },
      },
    },
    label: { selector: '.usa-label', external: true, elements: ['label'], description: 'Match for to the input ID.' },
    hint: { selector: '.usa-hint', external: true, description: 'Reference its ID from aria-describedby.' },
    error: { selector: '.usa-error-message', external: true, description: 'Describe how to correct the error.' },
  },
  variants: {
    error: { part: 'root', class: 'usa-input--error', sharedWith: '.usa-textarea' },
    success: { part: 'root', class: 'usa-input--success', sharedWith: '.usa-textarea' },
  },
  javascript: { required: false },
  setup: ['Update the input ID, label for, description IDs and name when reusing this single-line example.'],
  review: [
    'Choose a suitable input type, autocomplete value and submission name. Verify label and hint wording.',
    'Check error announcements, aria-invalid and disabled behavior in context. aria-disabled alone does not block editing.',
  ],
})
