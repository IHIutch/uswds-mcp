import { createInterface } from 'node:readline'
import { app } from './server.js'

// Dispatch newline-delimited JSON-RPC in process, without opening a port.
for await (const body of createInterface({ input: process.stdin })) {
  const response = await app.request('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body,
  })
  const message = await response.text()
  if (message) console.log(message)
}
