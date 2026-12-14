import record from './accordion.json' with { type: 'json' }

const { version, sources, settings, unsupported } = record
const source = `https://github.com/uswds/uswds/blob/v${version}/`

export const accordion = {
  ...record,
  source,
  api: {
    component: 'accordion',
    source,
    sources,
    parts: {
      root: { selector: '.usa-accordion', contains: 'Repeated heading and panel pairs. Add usa-accordion--bordered for borders.' },
      heading: { selector: '.usa-accordion__heading', contains: 'A single button. Choose the heading level from the page outline. The example h4 is illustrative.' },
      button: {
        selector: 'button.usa-accordion__button',
        attributes: {
          type: 'button',
          'aria-controls': 'The ID of exactly one panel in this accordion, without #.',
          'aria-expanded': 'Render the string "true" or "false" for the initial state.',
        },
        label: 'Use a descriptive accessible name. USWDS draws the plus/minus icon with CSS.',
      },
      panel: {
        selector: '.usa-accordion__content',
        relationship: 'Sibling following its heading. Use a unique id matching the button’s aria-controls. The example adds usa-prose for typography.',
      },
    },
    behavior: {
      initialization: 'Load USWDS JS once. It reads aria-expanded and sets hidden on collapsed panels. Keep content available without JS.',
      activation: 'Click, Enter or Space toggles a native button. Expanded means aria-expanded="true" and no hidden attribute on the panel.',
      single: 'By default opening a panel closes its open siblings in the same accordion. All panels can close.',
      multiple: 'Add data-allow-multiple to the root to keep panels open, including on bordered accordions. Presence enables it even with value "false". Omit it for single-open behavior. A modifier class alone does not enable it.',
    },
    review: [
      'Compare the template locally. Distinguish defects visible in source from checks needing rendered HTML or a browser.',
      'For PHP loops, combine a page-unique accordion prefix with a unique row key. Escape the same ID for both attributes. Check two instances on one page for collisions.',
      'Flag missing targets, duplicate IDs and booleans output as 1 or an empty string. Check each control against the rendered document.',
      'Confirm USWDS styles and scripts are loaded. Use get_example for the canonical HTML and setup paths.',
      'Tab to each button and test Enter and Space. Verify visibility, hidden and aria-expanded together and check whether opening a second panel closes the first.',
    ],
  },
  styling: {
    component: 'accordion',
    source,
    sources: { defaults: sources.defaults, styles: sources.styles },
    settings,
    unsupported,
    scope: 'Defaults are Sass values. Unsupported settings exist upstream but have no guidance here. Token families are examples, not validation of a custom build.',
    icon: 'USWDS styles the button with CSS background icons for expanded and collapsed states. No separate indicator element is required.',
  },
}
