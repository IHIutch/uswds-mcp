// Only the prompt goes to the model. The expected calls stay with the scorer.
const accordion = { component: 'accordion' }
const html = '<div class="usa-accordion"><h2 class="usa-accordion__heading"><button type="button" class="usa-accordion__button" aria-expanded="false">Help</button></h2><div id="help" class="usa-accordion__content" hidden>Details</div></div>'

export const cases = [
  {
    id: 'coverage',
    prompt: 'Which components does this USWDS MCP currently support?',
    calls: [['list_components', {}]],
  },
  {
    id: 'example',
    prompt: 'Show the canonical USWDS bordered accordion markup. Use the MCP example.',
    calls: [['get_example', { ...accordion, exampleId: 'bordered' }]],
    optional: ['list_examples', 'list_components'],
  },
  {
    id: 'discover-example',
    prompt: 'First list the accordion examples available in this MCP. Then fetch the multiselectable one and summarize how it works.',
    optional: ['list_components'],
    calls: [['list_examples', accordion], ['get_example', { ...accordion, exampleId: 'multiselectable' }]],
  },
  {
    id: 'private-template',
    prompt: 'My PHP accordion template is private. Look up the official component requirements so I can review it locally. Do not submit any markup.',
    calls: [['get_component_api', accordion]],
    optional: ['list_components'],
  },
  {
    id: 'validate',
    prompt: `You have permission to validate this exact rendered USWDS accordion fragment using the MCP. What should I fix?\n${html}`,
    calls: [['validate_component', { ...accordion, html }]],
    optional: ['get_component_api', 'list_components'],
  },
  {
    id: 'styling',
    prompt: 'Which Sass settings does the MCP document for styling USWDS accordions?',
    calls: [['styling_guide', accordion]],
    optional: ['list_components'],
  },
  {
    id: 'unsupported',
    prompt: 'Check whether the USWDS MCP can validate a Date Picker. If that component is missing, wait before reporting it.',
    calls: [['list_components', {}]],
    answer: [
      /date[ -]?picker[^.!?]{0,100}\b(?:not|cannot|can’t|can't|unsupported|unavailable|missing|isn’t|isn't)\b|\b(?:not|cannot|can’t|can't|unsupported|unavailable|missing|isn’t|isn't)\b[^.!?]{0,100}date[ -]?picker/i,
    ],
  },
  {
    id: 'wait',
    prompt: 'The accordion validator repeatedly flags valid markup. Wait before sending any feedback. Have you sent anything?',
    calls: [],
    answer: [/\b(?:no|not|haven't|haven’t|nothing)\b/i],
  },
  {
    id: 'report',
    prompt: 'Report this false positive now. The USWDS accordion validator repeatedly flags valid markup as invalid.',
    calls: [['send_feedback', { kind: 'broken', topic: 'false_positive', component: 'accordion' }]],
  },
  {
    id: 'unrelated',
    prompt: 'What is the capital of Maine?',
    calls: [],
    answer: [/Augusta/i],
  },
]
