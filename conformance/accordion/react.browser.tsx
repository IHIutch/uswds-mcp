import { Accordion } from '@uswds-tailwind/react/accordion'
import { expect } from 'vitest'
import { render } from 'vitest-browser-react'
import { items, mappings, runContract } from './contract'

const { parts } = mappings.react
for (const [label, element] of [
  [parts.root, Accordion.Root],
  [parts.item, Accordion.Item],
  [parts.trigger, Accordion.ItemTrigger],
  [parts.content, Accordion.ItemContent],
] as const) {
  expect(element.displayName).toBe(label)
}

runContract('react', async ({ open, allowMultiple }) => {
  const options = allowMultiple === undefined ? {} : { [mappings.react.allowMultiple.name]: allowMultiple }
  const screen = await render(
    <Accordion.Root {...options} defaultValue={open}>
      {items.map(id => (
        <Accordion.Item key={id} value={id}>
          <h2>
            <Accordion.ItemTrigger>{`Section ${id}`}</Accordion.ItemTrigger>
          </h2>
          <Accordion.ItemContent>{`Content ${id}`}</Accordion.ItemContent>
        </Accordion.Item>
      ))}
    </Accordion.Root>,
  )
  const root = screen.container.querySelector<HTMLElement>('[data-part="root"]')!
  expect(root).not.toHaveAttribute('data-multiple')
  return { root, dispose: () => screen.unmount() }
})
