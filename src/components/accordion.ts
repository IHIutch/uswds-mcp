import { accordionData } from '../design-data/accordion.ts'
import { defineComponent } from './define-component.ts'

const { component, activation, core } = accordionData
const { name, displayName, description, implementations } = component
const { options, anatomy, slots, states, accessibility, documentBlocks } = component

// Preserve the paths used as validator rule IDs and by existing MCP clients.
export const accordion = {
  ...defineComponent({
    name, title: displayName, description, package: implementations[0].componentName,
    ...core,
  }),
  options, anatomy, slots, states, accessibility, documentBlocks, activation,
}
