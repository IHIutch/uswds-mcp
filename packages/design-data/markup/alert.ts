import { defineComponent } from '#markup/define-component'

export const alert = defineComponent({
  name: 'alert',
  title: 'Alert',
  package: 'usa-alert',
  description: 'Draw attention to an important message.',
  parts: {
    root: {
      selector: '.usa-alert',
      required: true,
      attributes: {
        role: { description: 'The error and emergency examples use role="alert". When choosing a role, consider how urgent the message is and when it appears.' },
      },
    },
    content: { selector: '.usa-alert__body', parent: 'root', required: true },
    title: {
      selector: '.usa-alert__heading',
      parent: 'content',
      elements: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      required: false,
      description: 'Optional heading. Match its level to the surrounding page.',
    },
    description: { selector: '.usa-alert__text', parent: 'content', required: true },
  },
  variants: {
    info: { part: 'root', class: 'usa-alert--info' },
    success: { part: 'root', class: 'usa-alert--success' },
    warning: { part: 'root', class: 'usa-alert--warning' },
    error: { part: 'root', class: 'usa-alert--error' },
    emergency: { part: 'root', class: 'usa-alert--emergency' },
    slim: { part: 'root', class: 'usa-alert--slim' },
    noIcon: { part: 'root', class: 'usa-alert--no-icon' },
  },
  javascript: { required: false },
  setup: ['Replace placeholder text and links. Match any heading to the page outline.'],
  review: [
    'Hide icons and inspect the message without relying on color. The text should identify the status and any action needed.',
    'At 200% zoom, check that the message and links remain readable without clipping.',
    'With a screen reader, trigger a dynamic status update. Expect the new message to be announced with appropriate urgency without moving focus.',
  ],
})
