import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'vite'

let url = process.env.EVAL_MCP_V2_URL
let server
try {
  if (!url) {
    server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
    await server.listen()
    url = new URL('/mcp/v2', server.resolvedUrls.local[0]).href
  }

  const cli = spawn('promptfoo', [
    'eval', '-c', 'evals/promptfoo/promptfooconfig.mjs', '--no-cache', '--no-share', '--no-table',
    ...process.argv.slice(2),
  ], {
    stdio: 'inherit',
    env: { ...process.env, EVAL_MCP_V2_URL: url, PROMPTFOO_DISABLE_TELEMETRY: '1', PROMPTFOO_DISABLE_UPDATE: '1' },
  })
  const [code] = await once(cli, 'exit')
  process.exitCode = code ?? 1
} finally {
  await server?.close()
}
