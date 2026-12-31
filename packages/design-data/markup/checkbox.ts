import { defineComponent } from '#markup/define-component'

export const checkbox = defineComponent({
  name: 'checkbox',
  title: 'Checkbox',
  package: 'usa-checkbox',
  description: 'Select one or more independent options.',
  parts: {
    root: {
      selector: '.usa-checkbox',
      required: true,
      description: 'One root per option. The examples group related options in a fieldset with a legend.',
    },
    input: {
      selector: '.usa-checkbox__input',
      elements: ['input'],
      parent: 'root',
      multiple: false,
      required: true,
      attributes: {
        type: { required: true, value: 'checkbox' },
        id: { required: true, unique: true },
        checked: { type: 'presence' },
        disabled: { type: 'presence' },
      },
    },
    label: {
      selector: '.usa-checkbox__label',
      elements: ['label'],
      parent: 'root',
      multiple: false,
      required: true,
      attributes: {
        for: { required: true, references: 'input.id', impact: 'The label may select a different option or fail to activate this input.', description: 'Match the input ID in this option.' },
      },
    },
    description: {
      evidence: 'tile',
      selector: '.usa-checkbox__label-description',
      parent: 'label',
      withinRoot: true,
      required: false,
    },
  },
  variants: {
    tile: { part: 'input', evidence: 'tile', class: 'usa-checkbox__input--tile' },
  },
  javascript: { required: false },
  setup: ['When reusing these examples, update input IDs and label for values together.'],
  review: [
    'Click each label, then Tab to the enabled checkbox and press Space. Focus should be visible and only that option should toggle.',
    'With a screen reader, move through related options. Expect the group question, individual labels and checked states to match what is displayed.',
  ],
})
