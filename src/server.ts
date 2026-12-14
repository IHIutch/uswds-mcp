import { H3 } from 'h3'
import { defineMcpHandler, defineTool } from 'h3-mcp'
import { z } from 'zod'
import { accordion } from './accordion.js'

const annotations = { readOnlyHint: true, openWorldHint: false }

const { version, sources, examples, source } = accordion
const component = z.string().describe('Component ID from list_components')
const components = [{ id: 'accordion', description: 'Show and hide sections of content.' }]
const choices = examples.map(({ id, description }) => ({ id, description }))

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

const listExamples = referenceTool(
  'list_examples',
  'List available USWDS example IDs and how their behavior differs.',
  { examples: choices },
)

const getExample = defineTool({
  name: 'get_example',
  annotations,
  description: 'Return rendered USWDS HTML, source paths and setup for an ID from list_examples.',
  inputSchema: z.object({ component, exampleId: z.string() }),
  handler: ({ component, exampleId }) => {
    if (component !== 'accordion') return reply({ error: 'Unknown component', components }, true)
    const example = examples.find(item => item.id === exampleId)
    if (!example) return reply({ error: 'Unknown example', examples: choices }, true)
    return reply({
      ...example,
      template: sources.template,
      source,
      setup: [
        'Load dist/js/uswds-init.min.js in the head before dist/css/uswds.min.css.',
        'Keep dist/img and dist/fonts alongside dist/css. Load dist/js/uswds.min.js before closing body.',
        'Match heading levels to the page. When repeating markup, change panel IDs and matching aria-controls together.',
      ],
    })
  },
})

function referenceTool(name: string, description: string, data: Record<string, unknown>) {
  return defineTool({
    name,
    annotations,
    description,
    inputSchema: z.strictObject({ component }),
    handler: ({ component }) => component === 'accordion'
      ? reply(data)
      : reply({ error: 'Unknown component', components }, true),
  })
}

const getComponentApi = referenceTool(
  'get_component_api',
  'Get USWDS anatomy, ARIA relationships and keyboard checks for reviewing HTML or PHP templates locally. Send only the component ID.',
  accordion.api,
)
const stylingGuide = referenceTool(
  'styling_guide',
  'Look up USWDS Sass settings by component, including defaults, affected parts and token families.',
  accordion.styling,
)

const app = new H3().all('/mcp', defineMcpHandler({
  name: 'uswds-mcp',
  version: '0.1.0',
  tools: [listComponents, listExamples, getExample, getComponentApi, stylingGuide],
}))

export default { fetch: app.fetch } satisfies ExportedHandler
