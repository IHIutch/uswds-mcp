// Portable component fields follow Adobe's draft component declaration.
// The Core bindings and activation examples are specific to USWDS.
const component = {
  $schema: 'https://opensource.adobe.com/spectrum-design-data/schemas/v0/component.schema.json',
  $id: 'https://uswds-mcp.com/design-data/accordion.json',
  specVersion: '1.0.0-draft',
  name: 'accordion',
  displayName: 'Accordion',
  description: 'Show and hide sections of content.',
  meta: { category: 'disclosure', documentationUrl: 'https://designsystem.digital.gov/components/accordion/' },
  documentBlocks: [
    { type: 'guideline', content: 'Use an accordion when people can identify the few sections they need by scanning the headings.' },
    { type: 'guideline', content: 'Keep short sections visible when opening them would add unnecessary steps.' },
    { type: 'accessibility', content: 'Leave panels visible in the initial HTML so people can read them if JavaScript fails. Let USWDS apply hidden during initialization.' },
  ],
  implementations: [
    { platform: 'web', implementation: 'uswds-core', componentName: 'usa-accordion', package: '@uswds/uswds' },
  ],
  options: {
    allowMultiple: { type: 'boolean', default: false, description: 'Keep other panels open when opening a panel.' },
    bordered: { type: 'boolean', default: false, description: 'Draw a border around each panel.' },
    iconPosition: {
      type: 'string', values: [{ value: 'start' }, { value: 'end' }],
      description: 'Override the theme’s icon position for this accordion. Start and end follow the reading direction.',
    },
  },
  anatomy: [
    { name: 'root', required: true, contains: ['heading', 'content'], description: 'Groups the sections that share an expansion policy.' },
    { name: 'heading', required: true, contains: ['trigger'], description: 'Introduces a section.' },
    { name: 'trigger', required: true, description: 'Toggles the associated panel.' },
    { name: 'content', required: true, description: 'Holds the section’s collapsible content.' },
  ],
  slots: [
    { name: 'trigger', part: 'trigger', description: 'The section label.' },
    { name: 'content', part: 'content', description: 'The section body.' },
  ],
  states: [
    { name: 'expanded', trigger: 'interaction', description: 'The associated panel is visible.', communicates: 'expanded' },
    { name: 'collapsed', trigger: 'interaction', description: 'The associated panel is hidden.', communicates: 'collapsed' },
  ],
  accessibility: { intents: ['expand', 'collapse'], keyboardIntents: ['activate'] },
} as const

// Panel numbers are one-based within the same accordion.
const activation = [
  { allowMultiple: false, before: [], activate: 1, after: [1] },
  { allowMultiple: false, before: [1], activate: 2, after: [2] },
  { allowMultiple: false, before: [2], activate: 2, after: [] },
  { allowMultiple: true, before: [1], activate: 2, after: [1, 2] },
  { allowMultiple: true, before: [1, 2], activate: 1, after: [2] },
] as const

const core = {
  parts: {
    root: {
      selector: '.usa-accordion',
      composedBy: '.usa-banner',
      required: true,
      attributes: {
        'data-allow-multiple': { type: 'presence' },
      },
    },
    heading: {
      selector: '.usa-accordion__heading',
      elements: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      parent: 'root',
      required: true,
      multiple: true,
      description: 'Choose a heading level that fits the page outline.',
    },
    trigger: {
      selector: '.usa-accordion__button',
      elements: ['button'],
      parent: 'heading',
      multiple: false,
      required: true,
      description: 'Give the button an accessible name. CSS supplies the plus/minus icon.',
      attributes: {
        type: { required: true, value: 'button', impact: 'A trigger inside a form could submit it unexpectedly.' },
        'aria-expanded': { required: true, values: ['true', 'false'], evidence: 'behavior', impact: 'The initial panel visibility and announced state may disagree.' },
        'aria-controls': {
          required: true,
          references: 'content.id',
          pairedAfterParent: true,
          evidence: 'toggle',
          impact: 'The trigger may toggle the wrong panel, even in another accordion. The intended panel may stay closed.',
          description: 'Set aria-controls to the unique ID of the panel following this heading, without #.',
        },
      },
    },
    content: {
      selector: '.usa-accordion__content',
      parent: 'root',
      required: true,
      multiple: true,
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
  stateBindings: {
    expanded: { 'aria-expanded': 'true', hidden: false },
    collapsed: { 'aria-expanded': 'false', hidden: true },
  },
  activationInputs: ['Enter', 'Space', 'click'],
  javascript: { required: true },
  behavior: {
    initialization: 'Load USWDS JS once. It reads aria-expanded and sets hidden on collapsed panels. Keep content available without JS.',
    activation: 'Click, Enter or Space toggles a native button. Expanded means aria-expanded="true" and no hidden attribute on the panel.',
    single: 'By default opening a panel closes its open siblings in the same accordion. All panels can close.',
    multiple: 'Add data-allow-multiple to the root to keep panels open, including on bordered accordions. Presence enables it even with value "false". Omit it for single-open behavior. A modifier class alone does not enable it.',
  },
  setup: ['Match heading levels to the page. When repeating markup, change panel IDs and matching aria-controls together.'],
  styling: { icon: 'USWDS styles the button with CSS background icons for expanded and collapsed states. No separate indicator element is required.' },
  review: [
    'Review the template locally. Flag issues you can see in source and identify which checks need rendered HTML or a browser.',
    'For PHP loops, combine a page-unique accordion prefix with a unique row key. Escape the same ID for both attributes. Check two instances on one page for collisions.',
    'Flag missing targets, duplicate IDs and booleans output as 1 or an empty string. Check each control against the rendered document.',
    'Check that the page loads the USWDS styles and scripts. Use get_example for markup and asset paths.',
    'Tab to each trigger. Focus should be visible. Press Enter and Space in turn. The corresponding panel should open and close, with hidden and aria-expanded matching its visibility.',
    'Open two panels in one accordion. The first should close unless data-allow-multiple is present. A separate accordion should keep its state.',
    'With a screen reader, toggle a panel. Expect the trigger name and expanded or collapsed state. Collapsed content should be skipped.',
  ],
} as const

const examples = {
  default: 'Opening a panel closes its siblings.',
  bordered: 'Add a border around each panel.',
  multiselectable: 'Allow multiple panels to stay open.',
  'icon-start': 'Place icons at the start of the button.',
  'icon-end': 'Place icons at the end of the button.',
}

const settings = {
  '$theme-accordion-background-color': { kind: 'color', part: 'content', target: 'panel background' },
  '$theme-accordion-border-color': { kind: 'color', part: 'content', when: { bordered: true }, target: 'bordered panel border' },
  '$theme-accordion-border-width': { kind: 'spacing', part: 'content', when: { bordered: true }, target: 'bordered panel border' },
  '$theme-accordion-button-background-color': { kind: 'color', part: 'trigger', target: 'button background' },
  '$theme-accordion-font-family': { kind: 'family', part: 'root', target: 'accordion and heading font family' },
  '$theme-accordion-icon-position': {
    kind: 'position', part: 'trigger', target: 'default icon position', option: 'iconPosition',
    values: component.options.iconPosition.values.map(item => item.value),
  },
} as const

export const accordionData = { component, activation, core, examples, settings } as const
