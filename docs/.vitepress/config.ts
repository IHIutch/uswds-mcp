import type { UserConfig } from 'vitepress'
import pages from './components.json' with { type: 'json' }

export default {
  title: 'USWDS MCP',
  description: 'An independent implementation guide and markup validator for the U.S. Web Design System.',
  head: [['link', { rel: 'icon', href: '/mark.svg' }]],
  appearance: false,
  vite: { esbuild: { tsconfigRaw: { compilerOptions: { target: 'es2022' } } } },
  themeConfig: {
    logo: '/mark.svg',
    search: { provider: 'local' },
    nav: [
      { text: 'Guide', link: '/guide' },
      { text: 'Tools', link: '/tools' },
      { text: 'Components', link: '/components/', activeMatch: '^/components/' },
      { text: 'Playground', link: '/playground' },
    ],
    sidebar: [
      { text: 'Overview', items: [
        { text: 'Getting started', link: '/guide' },
        { text: 'MCP tools', link: '/tools' },
        { text: 'Playground', link: '/playground' },
        { text: 'About & privacy', link: '/about' },
      ] },
      { text: 'Components', link: '/components/', items: pages },
    ],
    footer: { message: 'Independent project · Unaffiliated with the USWDS team or the U.S. government.' },
  },
} satisfies UserConfig
