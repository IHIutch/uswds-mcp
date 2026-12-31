import { defineComponent } from '#markup/define-component'

export const radio = defineComponent({
  name: 'radio',
  title: 'Radio buttons',
  package: 'usa-radio',
  description: 'Select one option from a group of related choices.',
  parts: {
    root: { selector: '.usa-radio', required: true, description: 'One root per option.' },
    input: {
      selector: '.usa-radio__input',
      elements: ['input'],
      parent: 'root',
      required: true,
      multiple: false,
      group: { ancestor: 'fieldset', caption: 'legend', shared: 'name', exclusive: 'checked' },
      attributes: {
        type: { required: true, value: 'radio' },
        id: { required: true, unique: true },
        name: { required: true, description: 'Use the same name for all options in this question.' },
        value: { required: true, description: 'Provide a submission value for this option.' },
        checked: { type: 'presence' },
        disabled: { type: 'presence' },
        'aria-disabled': { values: ['true', 'false'] },
        'aria-describedby': { type: 'idrefs' },
      },
    },
    label: {
      selector: '.usa-radio__label',
      elements: ['label'],
      parent: 'root',
      required: true,
      multiple: false,
      attributes: {
        for: { required: true, references: 'input.id', impact: 'The label may select a different option or fail to activate this input.', description: 'Match the input ID in this option.' },
      },
    },
    description: {
      evidence: 'tile',
      selector: '.usa-radio__label-description',
      parent: 'label',
      description: 'The pinned tile example uses usa-checkbox__label-description here.',
    },
  },
  variants: { tile: { part: 'input', evidence: 'tile', class: 'usa-radio__input--tile' } },
  javascript: { required: false },
  setup: ['Use one fieldset and legend per question. Give each question a distinct name and each option a distinct ID and value.'],
  review: [
    'Tab into the group and use arrow keys. Visible focus and selection should move together among enabled choices. Selecting a label should select its option alone.',
    'Select answers in two questions and submit the form. Both values should be preserved. Check for accidental name reuse across fieldsets in the same form.',
    'With a screen reader, move between options. Expect the question, option name, position in the group and selection state.',
  ],
})
