/// <reference types="node" />
import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/server.ts' with { type: 'cf-worker' }

const commit = process.env.WORKERS_CI_COMMIT_SHA

export default defineConfig({
  worker: {
    name: 'uswds-mcp',
    domains: [{ hostname: 'uswds-mcp.com', production: true, previews: false }],
    workersDev: true,
    compatibilityDate: '2026-12-08',
    entrypoint,
    assets: {
      htmlHandling: 'drop-trailing-slash',
      notFoundHandling: '404-page',
      runWorkerFirst: ['/mcp', '/mcp/', '/mcp/v2', '/mcp/v2/'],
    },
    env: { MCP_SERVER_BUILD: commit ? bindings.text(commit) : undefined },
    observability: { enabled: true, traces: { enabled: true } },
  },
})
