import { defineConfig } from 'cf/config'
import * as entrypoint from './src/server.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'uswds-mcp',
    domains: [{ hostname: 'uswds-mcp.com', production: true, previews: false }],
    workersDev: true,
    compatibilityDate: '2026-12-08',
    entrypoint,
    observability: { enabled: true, traces: { enabled: true } },
  },
})
