import { H3 } from 'h3'
import { defineMcpHandler, defineTool } from 'h3-mcp'
import { z } from 'zod'
import accordion from './accordion.json' with { type: 'json' }

const annotations = { readOnlyHint: true, openWorldHint: false }

const { version, template, examples } = accordion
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

const listExamples = defineTool({
  name: 'list_examples',
  annotations,
  description: 'List available USWDS example IDs and how their behavior differs.',
  inputSchema: z.object({ component }),
  handler: ({ component }) => component === 'accordion'
    ? reply({ examples: choices })
    : reply({ error: 'Unknown component', components }, true),
})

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
      template,
      source: `https://github.com/uswds/uswds/blob/v${version}/`,
      setup: [
        'Load dist/js/uswds-init.min.js in the head before dist/css/uswds.min.css.',
        'Keep dist/img and dist/fonts alongside dist/css. Load dist/js/uswds.min.js before closing body.',
        'Match heading levels to the page. When repeating markup, change panel IDs and matching aria-controls together.',
      ],
    })
  },
})

const app = new H3().all('/mcp', defineMcpHandler({
  name: 'uswds-mcp',
  version: '0.1.0',
  tools: [listComponents, listExamples, getExample],
}))

export default { fetch: app.fetch } satisfies ExportedHandler
