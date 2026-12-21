import { expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import component from '../../accordion-with-contract.mjs'
import comparison from './comparison.json'
import { checkReferences } from '../../contract.mjs'

interface Fixture {
  root: HTMLElement
  dispose: () => void | Promise<void>
}

interface Options {
  allowMultiple?: boolean
  open: string[]
}

const { scenarios, mappings: official, items } = component.$extensions['com.uswds-mcp']
export const mappings = { ...official, ...comparison.mappings }
export { items }

// Locate panels by their own content. Following aria-controls would hide swapped IDs.
function parts(root: HTMLElement, id: string) {
  const scope = page.elementLocator(root)
  const trigger = scope.getByRole('button', { name: `Section ${id}`, exact: true })
  const panel = scope.getByText(`Content ${id}`, { exact: true })
  return { trigger, panel }
}

type Pair = ReturnType<typeof parts>
const assertions = {
  'accordion.association': function ({ trigger, panel }: Pair, context: string) {
    const id = panel.element().id
    expect(id, context).not.toBe('')
    expect(document.querySelectorAll(`#${CSS.escape(id)}`), context).toHaveLength(1)
    expect(trigger.element().getAttribute('aria-controls'), context).toBe(id)
  },
  'accordion.expanded': async function ({ trigger, panel }: Pair, context: string, expanded: boolean) {
    await expect.element(trigger, { message: context }).toHaveAttribute('aria-expanded', String(expanded))
    expect(panel.element().hasAttribute('hidden'), context).toBe(!expanded)
    if (expanded)
      await expect.element(panel, { message: context }).toBeVisible()
    else
      await expect.element(panel, { message: context }).not.toBeVisible()
  },
}

export function resolveBrowserChecks(declaration: typeof component) {
  // A standalone Vitest run skips the repository's Node validation step.
  checkReferences(declaration)
  const { checks } = declaration.$extensions['com.uswds-mcp']
  const remaining = new Map(Object.entries(assertions))
  const resolved = checks.filter(check => check.verification === 'browser').map(({ id }) => {
    const verify = remaining.get(id)
    if (!verify)
      throw new Error(`No browser assertion for ${id}`)
    remaining.delete(id)
    return { id, verify }
  })
  if (remaining.size)
    throw new Error(`Missing browser check declaration for ${[...remaining.keys()].join(', ')}`)
  return resolved
}

const browserChecks = resolveBrowserChecks(component)

export async function verifyState(root: HTMLElement, context: string, open: string[]) {
  for (const id of items) {
    const pair = parts(root, id)
    for (const check of browserChecks)
      await check.verify(pair, `${context} / item ${id} / ${check.id}`, open.includes(id))
  }
}

function verifyStyling(root: HTMLElement, open: string[]) {
  for (const id of items) {
    const { trigger, panel } = parts(root, id)
    const item = trigger.element().closest('[data-part="item"]')
    expect(item).toContainElement(panel.element())
    for (const element of [item, trigger.element(), panel.element()])
      expect(element).toHaveAttribute('data-state', open.includes(id) ? 'open' : 'closed')
  }
}

export function runContract(implementation: keyof typeof mappings, mount: (options: Options) => Fixture | Promise<Fixture>) {
  const { label: name } = mappings[implementation]
  for (const scenario of scenarios) {
    it(`${name} / ${scenario.id}`, async ({ onTestFinished }) => {
      const { root, dispose } = await mount(scenario.given)
      onTestFinished(dispose)
      window.focus()

      async function check(step: number, open: string[]) {
        await verifyState(root, `${name} / ${scenario.id} / step ${step}`, open)
        if (implementation !== 'uswds')
          verifyStyling(root, open)
      }

      await check(0, scenario.given.open)
      if (scenario.given.focus)
        parts(root, scenario.given.focus).trigger.element().focus()
      for (const [index, step] of scenario.steps.entries()) {
        const { trigger } = parts(root, step.target)
        if (step.action === 'click') {
          await trigger.click()
        }
        else {
          expect(document.activeElement).toBe(trigger.element())
          const key = { Enter: '{Enter}', Space: ' ' }[step.action]
          if (!key)
            throw new Error(`Unsupported action ${step.action}`)
          await userEvent.keyboard(key)
        }
        await check(index + 1, step.expectOpen)
        if ('expectFocus' in step && typeof step.expectFocus === 'string')
          expect(document.activeElement).toBe(parts(root, step.expectFocus).trigger.element())
      }
    })
  }
}
