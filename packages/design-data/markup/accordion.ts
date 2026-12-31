import { defineComponent } from '#markup/define-component'

export const accordion = defineComponent({
  name: 'accordion',
  title: 'Accordion',
  package: 'usa-accordion',
  description: 'Show and hide sections of content.',
  parts: {
    root: {
      selector: '.usa-accordion', composedBy: '.usa-banner', required: true,
      attributes: { 'data-allow-multiple': { type: 'presence' } },
    },
    heading: {
      selector: '.usa-accordion__heading', elements: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      parent: 'root', required: true, multiple: true,
      description: 'Choose a heading level that fits the page outline.',
    },
    trigger: {
      selector: '.usa-accordion__button', elements: ['button'], parent: 'heading', multiple: false, required: true,
      description: 'Give the button an accessible name. CSS supplies the plus/minus icon.',
      attributes: {
        type: { required: true, value: 'button', impact: 'A trigger inside a form could submit it unexpectedly.' },
        'aria-expanded': {
          required: true, values: ['true', 'false'], evidence: 'behavior',
          impact: 'The initial panel visibility and announced state may disagree.',
        },
        'aria-controls': {
          required: true, references: 'content.id', pairedAfterParent: true, evidence: 'toggle',
          impact: 'The trigger may toggle the wrong panel, even in another accordion. The intended panel may stay closed.',
          description: 'Set aria-controls to the unique ID of the panel following this heading, without #.',
        },
      },
    },
    content: {
      selector: '.usa-accordion__content', parent: 'root', required: true, multiple: true,
      description: 'Place the panel immediately after its heading. The example uses usa-prose for typography.',
      attributes: { id: { required: true, unique: true } },
    },
  },
  variants: {
    bordered: { option: 'bordered', value: true, part: 'root', class: 'usa-accordion--bordered' },
    multiselectable: { option: 'allowMultiple', value: true, part: 'root', attribute: 'data-allow-multiple' },
    iconStart: { option: 'iconPosition', value: 'start', part: 'root', class: 'usa-accordion--icon-start' },
    iconEnd: { option: 'iconPosition', value: 'end', part: 'root', class: 'usa-accordion--icon-end' },
  },
  javascript: { required: true },
  behavior: {
    initialization: 'Load USWDS JS once. It reads aria-expanded and sets hidden on collapsed panels. Keep content available without JS.',
    activation: 'Click, Enter or Space toggles a native button. Expanded means aria-expanded="true" and no hidden attribute on the panel.',
    single: 'By default opening a panel closes its open siblings in the same accordion. All panels can close.',
    multiple: 'Add data-allow-multiple to the root to keep panels open, including on bordered accordions. Presence enables it even with value "false". Omit it for single-open behavior. A modifier class alone does not enable it.',
  },
  setup: [
    'Match heading levels to the page. When repeating markup, change panel IDs and matching aria-controls together.',
    'To start with a section open, set aria-expanded="true" on its button. In single-open mode, mark at most one section open.',
  ],
  styling: {
    icon: 'The plus and minus icons come from CSS. The theme places them at the start of the line, on the left in left-to-right text and the right in right-to-left text. Use usa-accordion--icon-start or usa-accordion--icon-end on the group to override the theme. No separate icon element is needed.',
  },
  review: [
    'Review the template locally. Flag issues you can see in source and identify which checks need rendered HTML or a browser.',
    'For PHP loops, combine a page-unique accordion prefix with a unique row key. Escape the same ID for both attributes. Check two instances on one page for collisions.',
    'Flag missing targets, duplicate IDs and booleans output as 1 or an empty string. Check each control against the rendered document.',
    'Check that the page loads the USWDS styles and scripts. Use get_example for markup and asset paths.',
    'Tab to each trigger. Focus should be visible. Press Enter and Space in turn. The corresponding panel should open and close, with hidden and aria-expanded matching its visibility.',
    'Open two panels in one accordion. The first should close unless data-allow-multiple is present. A separate accordion should keep its state.',
    'With a screen reader, toggle a panel. Expect the trigger name and expanded or collapsed state. Collapsed content should be skipped.',
  ],
})
