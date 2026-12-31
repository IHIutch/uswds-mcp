import { createServer } from 'vite'
import { connectMcp } from '../../scripts/mcp-client.mjs'

export async function withLookup(run) {
  let url = process.env.EVAL_MCP_URL
  let server
  let client
  try {
    if (!url) {
      server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
      await server.listen()
      url = new URL('/mcp/v2', server.resolvedUrls.local[0])
    }
    client = await connectMcp(url, 'uswds-promptfoo')
    const { tools } = await client.listTools()
    const tool = tools.find(tool => tool.name === 'get_component' && tool.annotations?.readOnlyHint)
    if (!tool) throw new Error('The MCP endpoint must expose a read-only get_component tool')
    const expanded = Object.hasOwn(tool.inputSchema.properties, 'view')
    const call = (args, signal) => client.callTool({
      name: tool.name,
      arguments: expanded ? { view: 'declaration', ...args } : args,
    }, undefined, { signal })
    return await run({ tool, call, expanded })
  } finally {
    try {
      await client?.close()
    } finally {
      await server?.close()
    }
  }
}
