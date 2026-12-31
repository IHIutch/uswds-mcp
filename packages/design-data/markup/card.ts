import { defineComponent } from '#markup/define-component'

export const card = defineComponent({
  name: 'card',
  title: 'Card',
  package: 'usa-card',
  description: 'Group related content, optional media and actions in a container.',
  parts: {
    root: { selector: '.usa-card', required: true },
    container: { selector: '.usa-card__container', parent: 'root', required: true, multiple: false },
    header: { selector: '.usa-card__header', parent: 'container', multiple: false },
    heading: {
      selector: '.usa-card__heading',
      parent: 'header',
      required: true,
      elements: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
    },
    media: { selector: '.usa-card__media', parent: 'container', multiple: false },
    image: { selector: '.usa-card__img', parent: 'media', required: true, description: 'Wrapper around the image.' },
    body: { selector: '.usa-card__body', parent: 'container' },
    footer: { selector: '.usa-card__footer', parent: 'container', multiple: false },
  },
  variants: {
    flag: { part: 'root', class: 'usa-card--flag' },
    mediaRight: { part: 'root', class: 'usa-card--media-right' },
    headerFirst: { part: 'root', class: 'usa-card--header-first' },
    inset: { part: 'media', class: 'usa-card__media--inset' },
    exdent: { part: 'media', class: 'usa-card__media--exdent' },
  },
  javascript: { required: false },
  setup: ['Use usa-card-group for a list of cards. Replace demo images, alternative text and destinations.'],
  review: [
    'At narrow widths and 200% zoom, inspect the card. Text and actions should remain available without overlap, including in flag layouts.',
    'Tab through the card actions. Focus should be visible in a logical order and each link should reach its intended destination.',
    'With a screen reader, navigate by headings and links. The heading level should fit the page and link names should identify each action. Check that meaningful images have useful alternatives.',
  ],
})
