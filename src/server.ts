import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import accordion from './accordion.json' with { type: 'json' }

export const server = new McpServer({ name: 'uswds-mcp', version: '0.1.0' })

const { version, template, examples } = accordion
const component = z.literal('accordion')
const choices = examples.map(({ id, description }) => ({ id, description }))

function reply(data: Record<string, unknown>, isError = false) {
  const result = { version, ...data }
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
    structuredContent: result,
    isError,
  }
}

server.registerTool('list_components', {
  description: 'List components covered by this USWDS snapshot.',
  inputSchema: {},
}, () => reply({
  components: [{ id: 'accordion', description: 'Show and hide sections of content.' }],
}))

server.registerTool('list_examples', {
  description: 'List available USWDS example IDs and how their behavior differs.',
  inputSchema: { component },
}, () => reply({ examples: choices }))

server.registerTool('get_example', {
  description: 'Return rendered USWDS HTML, source paths and setup for an ID from list_examples.',
  inputSchema: { component, exampleId: z.string() },
}, ({ exampleId }) => {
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
})
