import { isDeepStrictEqual } from 'node:util'
import { components } from 'uswds-design-data/components'

export function checkV2Catalog(tools) {
  const [tool] = tools
  const annotations = tool?.metadata?.mcp?.annotations
  if (tools.length !== 1 || tool.name !== 'get_component'
      || annotations?.readOnlyHint !== true || annotations.destructiveHint === true) {
    throw new Error('Expected only read-only get_component at the v2 endpoint')
  }
  const schema = tool.inputSchema
  const ids = schema?.properties?.component?.enum
  if (!Array.isArray(ids) || !isDeepStrictEqual([...ids].sort(), Object.keys(components).sort())
      || !schema.required?.includes('component')) {
    throw new Error('get_component does not match the built v2 component catalog')
  }
}

export function lookupEvidence({ component }, result) {
  const known = Object.hasOwn(components, component)
  if (result.isError) return { outcome: known ? 'error' : 'rejected' }
  const [block] = result.content ?? []
  if (!known || block?.type !== 'text'
      || !isDeepStrictEqual(result.structuredContent, components[component])
      || !isDeepStrictEqual(JSON.parse(block.text), components[component])) {
    return { outcome: 'invalid' }
  }
  if (component === 'time-picker' && result.structuredContent.options.step.default !== 30) {
    return { outcome: 'invalid' }
  }
  return { outcome: 'retrieved', declaration: result.structuredContent }
}
