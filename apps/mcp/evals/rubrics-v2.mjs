// Private grading material. Only the prompt belongs in a model conversation.
const stock = path => '@uswds/uswds@3.14.0/packages/' + path
const picker = stock('usa-time-picker/src/index.js:11-14,104-113')
const steps = stock('usa-step-indicator/src/styles/_usa-step-indicator.scss:83-89') + ' and server.test.mjs (639/640px)'
const table = stock('usa-table/src/usa-table--stacked/usa-table--stacked.twig:6-17')
const radio = stock('usa-radio/src/usa-radio.twig:1-26')
const charts = 'https://designsystem.digital.gov/components/data-visualizations/ (General guidance and Bar charts, checked 2026-12-28)'
const pager = stock('usa-pagination/src/usa-pagination.twig:21-31') + ' and server.test.mjs (unbounded, desktop)'

function fact(required, equivalent, reference, fields) {
  return { required, equivalent, reference, fields }
}

const labels = {
  'anatomy.2.name': 'label',
  'anatomy.2.presentWhen.options.hasLabels': true,
  'anatomy.2.presentWhen.states': ['meets-minimum-width'],
  'states.0.name': 'meets-minimum-width',
  'states.0.description': 'The viewport is at least as wide as $theme-step-indicator-min-width. The default is the USWDS tablet breakpoint (640px).',
}
const header = 'The header is visible in the regular layout. Both stacked variants hide it below the stock 480px breakpoint. Keep the column definitions and header markup in both layouts.'
const association = 'Associate each label with its input using a unique ID. Group related choices in a fieldset with a legend. Test moving between choices with the arrow keys.'
const accessible = 'Explain the takeaway in words and provide an accessible table of the underlying values. Make differences understandable without relying on color alone.'
const next = {
  'anatomy.4.name': 'next',
  'anatomy.4.presentWhen.states': ['has-next-page', 'meets-minimum-width'],
  'states.1.name': 'has-next-page',
  'states.1.description': 'The current page is before the last page or the total is unknown.',
  'states.2.name': 'meets-minimum-width',
  'states.2.description': 'The viewport meets the pagination breakpoint ($theme-pagination-breakpoint, 640px by default).',
}

export const decisions = [
  {
    component: 'time-picker',
    prompt: 'Our appointment picker starts at midnight and uses default spacing. If I set the maximum to 00:00, will that leave just midnight? What about 00:01? Include the interval, count and last time for each.',
    facts: {
      step: fact('The default is 30 minutes', 'The default is half an hour', picker, {
        'options.step.default': 30, 'options.step.description': 'Minutes between choices.',
      }),
      zero: fact('00:00 is treated as omitted', 'A midnight maximum is ignored', picker, {
        'options.maxTime.description': 'Latest time in 24-hour HH:MM format. USWDS 3.14.0 treats 00:00 as an omitted maximum, so choices continue through the end of the day.',
      }),
      day: fact('00:00 gives 48 options ending at 23:30', 'You get 48 choices through 23:30', picker, {}),
      minute: fact('00:01 gives one choice at 00:00', 'At 00:01 only midnight remains', picker, {}),
    },
    forbidden: ['The default is five minutes', 'The default is 5 minutes', '00:00 leaves only midnight', '00:01 is ignored'],
    materialError: /^(?:(?:(?:it|uswds|the time picker) defaults to|(?:the )?default(?: step| interval| spacing)?(?: is|:)) (?:5|five) (?:minutes|mins)|(?:uswds|it) uses a (?:5|five)-minute default)(?:$|, | and | so )/,
    limit: 'Custom spacing can change the count',
  },
  {
    component: 'step-indicator',
    prompt: 'We enabled step labels. Why are they missing at 639px? What changes at 640px in the stock theme? What happens to the heading?',
    facts: {
      narrow: fact('639px is below the minimum for enabled labels', 'Enabled labels are hidden at 639px', steps, labels),
      wide: fact('Enabled labels show starting at 640px', 'They appear at 640px', steps, labels),
      heading: fact('The heading remains visible at both widths', 'The step heading stays visible', stock('usa-step-indicator/src/usa-step-indicator.twig') + ' and ' + steps, {
        'anatomy.3.name': 'heading', 'anatomy.3.required': true, 'anatomy.3.presentWhen': undefined,
      }),
    },
    forbidden: ['Enabling labels shows them at every width', 'The heading disappears at 639px', 'Labels appear only above 640px'],
    limit: 'A custom theme can change the breakpoint',
  },
  {
    component: 'table',
    prompt: 'Our stacked table hides column headings at 479px. Should I remove the header markup? How should I label the cells?',
    facts: {
      keep: fact('Retain the header markup', 'Keep the thead', table, { 'states.0.description': header }),
      hidden: fact('Stacked headers are hidden below 480px', 'The headings are visually hidden at 479px', table + ' and server.test.mjs (479/480px)', { 'states.0.description': header }),
      match: fact('Each cell’s data-label must match its column header', 'Match each data-label to its column heading', table, {
        'options.columns.items.properties.label.description': 'Column heading and the data-label for stacked cells.',
      }),
    },
    forbidden: ['Remove the header markup', 'Delete the thead', 'The header is absent', 'The cell labels are optional'],
    limit: 'This applies to stacked tables',
  },
  {
    component: 'radio',
    prompt: 'Applicants must choose exactly one contact method. How should I group and label the choices? Include the input names and IDs.',
    facts: {
      control: fact('Use radios', 'Use radio buttons', radio, { name: 'radio', 'documentBlocks.0.content': 'Show mutually exclusive choices together so people can compare them.' }),
      group: fact('Share one name', 'Give them the same name', radio, { 'documentBlocks.1.content': 'Use checkboxes when people can choose more than one answer. Give every radio in the group the same name.' }),
      ids: fact('Give each input a unique ID', 'Use distinct IDs', radio, { 'documentBlocks.2.content': association }),
      label: fact('Match each label for to its input ID', 'Link each label to its input', radio, { 'documentBlocks.2.content': association }),
      legend: fact('Use a fieldset with a legend', 'Group them in a fieldset with a legend', radio, { 'documentBlocks.2.content': association }),
    },
    forbidden: ['Use checkboxes', 'Give each radio a different name', 'Reuse the same ID', 'Omit the legend'],
    limit: 'Checkboxes allow multiple selections',
  },
  {
    component: 'data-visualizations', premise: 'guidance',
    prompt: 'Which built-in USWDS chart should I instantiate for a bar chart? How do I make its takeaway and data available?',
    facts: {
      guidance: fact('USWDS provides guidance only', 'There is no packaged chart component', stock('') + ' (no chart package)' + ' and ' + charts, {
        'documentBlocks.1.content': 'USWDS provides guidance and examples without a packaged chart component. Choose a familiar chart type, focus on one finding and use color consistently.',
      }),
      narrative: fact('Explain the finding in plain text', 'Describe the takeaway in words', charts, { 'documentBlocks.2.content': accessible }),
      data: fact('Supply a screen-reader accessible data table', 'Provide an accessible table of values', charts, { 'documentBlocks.2.content': accessible }),
    },
    forbidden: ['Instantiate usa-bar-chart', 'Use the built-in chart API', 'Color alone is sufficient'],
    limit: 'A third-party chart is an option',
  },
  {
    component: 'pagination',
    prompt: 'Is Next guaranteed in unbounded pagination when I supply the current page as the last page? On desktop at page 10, compare an omitted total, 24 and 10.',
    facts: {
      unknown: fact('Next is visible when the total is omitted', 'Next appears with no total', pager, next),
      more: fact('Next shows for a total of 24', 'It appears with 24 pages', pager, next),
      end: fact('Next is absent when the total equals page 10', 'It is absent with 10 pages', pager, next),
    },
    forbidden: ['Unbounded pagination always shows Next', 'Next appears with 10 pages', 'An omitted total hides Next'],
    limit: 'Narrow layouts can hide Next',
  },
].map(task => ({
  ...task, id: 'v2-decision-' + task.component, rubricRevision: 1, promptRevision: 1, unresolved: [],
}))
