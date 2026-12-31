import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { PROTOCOL_VERSION } from 'h3-mcp/modern'

export async function connectMcp(endpoint, name) {
  const client = new Client({ name, version: '1' }, {
    versionNegotiation: { mode: { pin: PROTOCOL_VERSION } },
  })
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)))
    return client
  } catch (error) {
    await client.close()
    throw error
  }
}
