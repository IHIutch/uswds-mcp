import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { componentPage } from './write-component-page.mjs'

export function writeComponentCatalog(version, declarations) {
  const entries = Object.values(declarations).sort((a, b) => a.name.localeCompare(b.name))
  const categories = Object.groupBy(entries, entry => entry.meta.category)
  // VitePress local search indexes Markdown files on disk, including each component's attributes.
  const pages = 'docs/components'
  mkdirSync(pages, { recursive: true })
  const suffix = '.generated.md'
  for (const file of readdirSync(pages))
    if (file.endsWith(suffix) && !Object.hasOwn(declarations, file.slice(0, -suffix.length)))
      unlinkSync(`${pages}/${file}`)

  const sidebar = []
  const sections = [`**${entries.length} declarations** for [USWDS ${version}](https://github.com/uswds/uswds/releases/tag/v${version}). [How to read the JSON](/design-data#read-the-schema)`]

  for (const category of Object.keys(categories).sort()) {
    const title = category[0].toUpperCase() + category.slice(1).replaceAll('-', ' ')
    sections.push(`## ${title} {#category-${category}}`)
    const items = []
    sidebar.push({ text: title, collapsed: true, items })
    for (const entry of categories[category]) {
      const { name, displayName, description, meta, $id } = entry
      const link = '/components/' + name
      items.push({ text: displayName, link })
      writeFileSync(`${pages}/${name}${suffix}`, componentPage(entry, version))
      sections.push(`### [${displayName}](${link}) {#${name}}`)
      const badge = entry.implementations ? '' : ' <Badge type="info" text="Guidance only" />'
      sections.push(`\`${name}\` · ${description}${badge}`)
      if (name === 'input-mask' || name === 'validation')
        sections.push(entry.documentBlocks.find(block => block.type === 'guideline').content)
      sections.push(`<a href="${new URL($id).pathname}" download aria-label="Download JSON for ${displayName}">Download JSON</a> · [USWDS guidance](${meta.documentationUrl})`)
    }
  }

  writeFileSync('docs/.vitepress/component-sidebar.generated.json', JSON.stringify(sidebar))
  writeFileSync('docs/.vitepress/components.generated.md', sections.join('\n\n') + '\n')
}
