import { execFileSync } from 'node:child_process'
import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig(({ command, mode }) => {
  // Workers Builds can invoke cf deploy directly, bypassing package scripts.
  if (command === 'build') execFileSync('pnpm', ['docs:build'], { stdio: 'inherit' })

  return {
    publicDir: 'docs/.vitepress/dist',
    // Parallel test Workers need separate storage and no shared inspector port.
    plugins: [cloudflare(mode === 'test' ? { persistState: false, inspectorPort: false } : {})],
    server: { host: '127.0.0.1', port: 8787 },
  }
})
