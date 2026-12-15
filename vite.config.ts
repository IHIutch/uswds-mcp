import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  // Parallel test Workers need separate storage and no shared inspector port.
  plugins: [cloudflare(mode === 'test' ? { persistState: false, inspectorPort: false } : {})],
  server: { host: '127.0.0.1', port: 8787 },
}))
