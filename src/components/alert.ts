import { defineComponent } from './define-component.js'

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
        role: { description: 'The error and emergency examples use alert. Choose an announcement strategy based on urgency and when the message appears.' },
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
    'Convey the message in text even when color and icons are unavailable.',
    'For dynamically inserted alerts, test announcements with assistive technology.',
  ],
})
