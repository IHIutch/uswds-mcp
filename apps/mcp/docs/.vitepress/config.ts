import { defineConfig } from 'vitepress'
import components from './component-sidebar.generated.json'

const origin = 'https://uswds-mcp.com'
const siteName = 'USWDS MCP'

const tools = [
  { text: 'Getting started', link: '/guide' },
  { text: 'Example prompts', link: '/workflows' },
  { text: 'Tool reference', link: '/tools' },
  { text: 'Validation coverage', link: '/coverage' },
]
const designData = [
  { text: 'Schema and example', link: '/design-data' },
  { text: 'Component catalog', link: '/components' },
  { text: 'Accordion contract', link: '/accordion' },
]
const about = [
  { text: 'Privacy and limitations', link: '/about' },
  { text: 'Terms of service', link: '/terms' },
]

export default defineConfig({
  title: siteName,
  description: 'Connect your coding agent to the USWDS MCP server and review component implementations.',
  cleanUrls: true,
  rewrites: { 'components/:name.generated.md': 'components/:name.md' },
  sitemap: { hostname: origin },
  head: [
    ['link', { rel: 'icon', href: '/mark.svg' }],
    ['meta', { property: 'og:site_name', content: siteName }],
    ['meta', { property: 'og:type', content: 'website' }],
  ],
  // Frontmatter keeps these tags in sync during client-side navigation too.
  transformPageData(page) {
    const path = page.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
    const url = new URL(path, origin).href
    const title = page.titleTemplate === false ? page.title : `${page.title} | ${siteName}`
    page.frontmatter.head = [
      ...(page.frontmatter.head ?? []),
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: page.description }],
    ]
  },
  transformHead({ pageData }) {
    if (pageData.isNotFound) return [['meta', { name: 'robots', content: 'noindex' }]]
    return [['script', {
      src: 'https://cdn.usefathom.com/script.js',
      'data-site': 'YSJHQDJK',
      'data-spa': 'auto',
      // VitePress updates the canonical after changing the browser URL.
      'data-canonical': 'false',
      defer: '',
    }]]
  },
  themeConfig: {
    logo: '/mark.svg',
    search: { provider: 'local' },
    nav: [...tools.slice(0, 3), { text: 'Design data', items: designData }],
    sidebar: {
      '/components/': [
        { text: 'Design data', items: designData },
        { text: 'Components', collapsed: false, items: components },
      ],
      '/': [
        { text: 'MCP tools', items: tools },
        { text: 'Design data', items: designData },
        { text: 'About', items: about },
      ],
    },
    footer: { message: 'Independent project. Unaffiliated with the USWDS team or the U.S. government.' },
  },
})
