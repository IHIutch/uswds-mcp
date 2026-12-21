import { accordionData } from '../accordion.generated.ts'
import { defineComponent } from './define-component.ts'

const { component, activation, core, checks } = accordionData
const { name, displayName, description, implementations } = component
const { options, anatomy, slots, states, accessibility, documentBlocks } = component

const implementation = implementations.find(row => row.implementation === 'uswds-core')
if (!implementation) throw new Error('Missing Core accordion implementation')

// Preserve the paths used as validator rule IDs and by existing MCP clients.
export const accordion = {
  ...defineComponent({
    name, title: displayName, description, package: implementation.componentName,
    ...core,
  }),
  options, anatomy, slots, states, accessibility, documentBlocks, activation, checks,
}
