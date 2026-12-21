import { expect, it } from 'vitest'
import component from '../../accordion-with-contract.mjs'
import { resolveBrowserChecks } from './contract'

it('rejects a declared browser check without an executable assertion', () => {
  const declaration = structuredClone(component)
  const { checks } = declaration.$extensions['com.uswds-mcp']
  checks.push({ ...checks[0]!, id: 'accordion.unsupported', verification: 'browser' })
  expect(() => resolveBrowserChecks(declaration)).toThrow(/accordion\.unsupported/)
})

it('rejects downgrading an executable check to manual review', () => {
  const declaration = structuredClone(component)
  const { checks } = declaration.$extensions['com.uswds-mcp']
  checks.find(check => check.id === 'accordion.expanded')!.verification = 'manual'
  expect(() => resolveBrowserChecks(declaration)).toThrow(/accordion\.expanded/)
})

it('rejects an Enter action in a Space scenario before registering browser cases', () => {
  const declaration = structuredClone(component)
  const { scenarios } = declaration.$extensions['com.uswds-mcp']
  const space = scenarios.find(scenario => scenario.id === 'accordion.space')!
  space.steps[1]!.action = 'Enter'
  expect(() => resolveBrowserChecks(declaration)).toThrow(/mislabeled accordion\.space/)
})
