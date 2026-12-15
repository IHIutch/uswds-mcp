import { defineConfig } from 'vitepress'

const pages = [
  { text: 'Getting started', link: '/guide' },
  { text: 'Example prompts', link: '/workflows' },
  { text: 'Tool reference', link: '/tools' },
  { text: 'Validation coverage', link: '/coverage' },
  { text: 'Privacy and limitations', link: '/about' },
]

export default defineConfig({
  title: 'USWDS MCP',
  description: 'Connect your coding agent to the USWDS MCP server and review component implementations.',
  head: [['link', { rel: 'icon', href: '/mark.svg' }]],
  themeConfig: {
    logo: '/mark.svg',
    search: { provider: 'local' },
    nav: pages.slice(0, 3),
    sidebar: pages,
    footer: { message: 'Independent project. Unaffiliated with the USWDS team or the U.S. government.' },
  },
})
