import { H3 } from 'h3'
import { defineMcpHandler, defineTool } from 'h3-mcp'
import { z } from 'zod'
import { components, lookup, source, version } from './components/index.js'

const annotations = { readOnlyHint: true, openWorldHint: false }
const component = z.string().describe('Component ID from list_components')

function reply(data: Record<string, unknown>, isError = false) {
  const result = { version, ...data }
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
    structuredContent: result,
    isError,
  }
}

const listComponents = defineTool({
  name: 'list_components',
  annotations,
  description: 'List components covered by this USWDS snapshot.',
  handler: () => reply({ components }),
})

function referenceTool(
  name: string,
  description: string,
  select: (record: NonNullable<ReturnType<typeof lookup>>) => Record<string, unknown>,
) {
  return defineTool({
    name,
    annotations,
    description,
    inputSchema: z.strictObject({ component }),
    handler: ({ component }) => {
      const record = lookup(component)
      return record ? reply(select(record)) : reply({ error: 'Unknown component', components }, true)
    },
  })
}

const listExamples = referenceTool(
  'list_examples',
  'List available USWDS example IDs and how their behavior differs.',
  ({ choices }) => ({ examples: choices }),
)

const getExample = defineTool({
  name: 'get_example',
  annotations,
  description: 'Return rendered USWDS HTML, source paths and setup for an ID from list_examples.',
  inputSchema: z.strictObject({ component, exampleId: z.string() }),
  handler: ({ component, exampleId }) => {
    const record = lookup(component)
    if (!record) return reply({ error: 'Unknown component', components }, true)
    const example = record.examples.find(item => item.id === exampleId)
    if (!example) return reply({ error: 'Unknown example', examples: record.choices }, true)
    const setup = [
      'Load dist/css/uswds.min.css. Keep dist/img and dist/fonts alongside dist/css.',
      ...record.spec.setup,
    ]
    if (record.spec.javascript.required) {
      setup.unshift('Load dist/js/uswds-init.min.js in the head before CSS and dist/js/uswds.min.js before closing body.')
    }
    return reply({ ...example, source, setup })
  },
})

const getComponentApi = referenceTool(
  'get_component_api',
  'Get USWDS parts, attributes, variants and review guidance for HTML or PHP templates. Send only the component ID.',
  ({ spec, sources, choices }) => ({ ...spec, component: spec.name, source, sources, examples: choices.map(item => item.id) }),
)

const stylingGuide = referenceTool(
  'styling_guide',
  'Look up USWDS Sass settings by component, including defaults, affected parts and token families.',
  ({ spec, sources, settings, unsupported }) => ({
    component: spec.name,
    source,
    sources: { defaults: sources.defaults, styles: sources.styles },
    settings,
    unsupported,
    ...spec.styling,
    scope: 'Defaults are Sass values. Unsupported settings exist upstream but have no guidance here. Token families are examples, not validation of a custom build.',
  }),
)

const app = new H3().all('/mcp', defineMcpHandler({
  name: 'uswds-mcp',
  version: '0.1.0',
  tools: [listComponents, listExamples, getExample, getComponentApi, stylingGuide],
}))

export default { fetch: app.fetch } satisfies ExportedHandler
