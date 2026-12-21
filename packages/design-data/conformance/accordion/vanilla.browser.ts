import { Accordion } from '@uswds-tailwind/compat/accordion'
import { expect } from 'vitest'
import { items, mappings, runContract } from './contract'

runContract('vanilla', ({ open, allowMultiple }) => {
  const root = document.createElement('div')
  root.dataset.scope = 'accordion'
  root.dataset.part = 'root'
  root.toggleAttribute(mappings.vanilla.allowMultiple.name, allowMultiple === true)
  root.innerHTML = items.map(id => `
    <div data-part="item" data-value="${id}" data-state="${open.includes(id) ? 'open' : 'closed'}">
      <h2><button data-part="item-trigger">Section ${id}</button></h2>
      <div data-part="item-content">Content ${id}</div>
    </div>
  `).join('')
  const { parts } = mappings.vanilla
  for (const attr of parts.root.split(' '))
    expect(root.matches(`[${attr}]`)).toBe(true)
  for (const attr of [parts.item, parts.trigger, parts.content])
    expect(root.querySelectorAll(`[${attr}]`)).toHaveLength(items.length)
  document.body.append(root)
  const instance = Accordion.getOrCreateInstance(root)
  return {
    root,
    dispose() {
      instance.destroy()
      root.remove()
    },
  }
})
