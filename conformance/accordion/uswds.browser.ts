import accordion from '@uswds/uswds/js/usa-accordion'
import { expect } from 'vitest'
import { page } from 'vitest/browser'
import { mappings, runContract } from './contract'

const { uswds } = mappings

runContract('uswds', ({ open, allowMultiple }) => {
  const fixture = document.createElement('div')
  fixture.innerHTML = uswds.example.join('\n')
  const root = fixture.querySelector<HTMLElement>(uswds.parts.root)!
  expect(root.hasAttribute(uswds.allowMultiple.name)).toBe(false)
  expect(root.querySelectorAll(uswds.parts.heading)).toHaveLength(2)
  expect(root.querySelectorAll(uswds.parts.trigger)).toHaveLength(2)
  expect(root.querySelectorAll(uswds.parts.content)).toHaveLength(2)
  if (allowMultiple)
    root.setAttribute(uswds.allowMultiple.name, '')
  document.body.append(fixture)
  for (const id of open)
    page.elementLocator(root).getByRole('button', { name: `Section ${id}` }).element().setAttribute('aria-expanded', 'true')
  accordion.on(root)
  return {
    root,
    dispose() {
      accordion.off(root)
      fixture.remove()
    },
  }
})
