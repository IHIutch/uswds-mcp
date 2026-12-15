import { defineComponent } from './define-component.ts'

export const breadcrumb = defineComponent({
  name: 'breadcrumb',
  title: 'Breadcrumb',
  package: 'usa-breadcrumb',
  description: 'Show the path from the site hierarchy to the current page.',
  parts: {
    root: {
      selector: '.usa-breadcrumb',
      required: true,
      elements: ['nav'],
      attributes: {
        'aria-label': { required: true, alternative: 'aria-labelledby', description: 'Name the navigation with aria-label or aria-labelledby.' },
      },
    },
    list: {
      selector: '.usa-breadcrumb__list',
      parent: 'root',
      elements: ['ol'],
      required: true,
      multiple: false,
    },
    item: {
      selector: '.usa-breadcrumb__list-item',
      parent: 'list',
      elements: ['li'],
      required: true,
      multiple: true,
      attributes: {
        'aria-current': { position: 'last', required: true, value: 'page' },
      },
    },
    link: {
      selector: '.usa-breadcrumb__link',
      parent: 'item',
      elements: ['a'],
      requiredExceptLast: true,
      multiple: false,
      attributes: {
        href: { required: true, description: 'Link to the corresponding ancestor page.' },
      },
    },
  },
  variants: {
    truncate: { part: 'root', class: 'usa-breadcrumb--truncate' },
  },
  javascript: { required: false },
  setup: ['Replace placeholder links and labels. Mark the final list item with usa-current and aria-current="page".'],
  review: [
    'Follow each ancestor link. Its destination should match the corresponding level in the site hierarchy.',
    'Tab through the links at 200% zoom. Focus should remain visible and the current location should remain understandable even with truncation.',
    'With a screen reader, find the breadcrumb navigation. Expect a named landmark and an ordered trail ending at the current page.',
  ],
})
