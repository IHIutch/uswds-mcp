import { expect, it } from 'vitest'
import { items, verifyState } from './contract'

it('rejects swapped associations through the shared DOM checks', async ({ onTestFinished }) => {
  const root = document.createElement('div')
  root.innerHTML = items.map(id => `
    <button aria-expanded="false" aria-controls="panel-${id}">Section ${id}</button>
    <div id="panel-${id}" hidden>Content ${id}</div>
  `).join('')
  document.body.append(root)
  onTestFinished(() => root.remove())
  const context = 'broken / accordion.single-expansion / step 0'
  await verifyState(root, context, [])
  const [first, second] = root.querySelectorAll('button')
  first!.setAttribute('aria-controls', 'panel-b')
  second!.setAttribute('aria-controls', 'panel-a')
  await expect(verifyState(root, context, []))
    .rejects
    .toThrow(/broken .*accordion\.single-expansion .*step 0 .*item a.*association.*panel-b.*panel-a/)
})
