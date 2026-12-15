import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  // Parallel test Workers must not share a persistent SQLite database.
  plugins: [cloudflare(mode === 'test' ? { persistState: false } : {})],
  server: { host: '127.0.0.1', port: 8787 },
}))
