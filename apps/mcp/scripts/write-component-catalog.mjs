import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { componentPage } from './write-component-page.mjs'

function prepareDirectory(directory, suffix, declarations) {
  mkdirSync(directory, { recursive: true })
  for (const file of readdirSync(directory))
    if (file.endsWith(suffix) && !Object.hasOwn(declarations, file.slice(0, -suffix.length)))
      unlinkSync(`${directory}/${file}`)
}

export function writeComponentCatalog(version, declarations) {
  const entries = Object.values(declarations).sort((a, b) => a.name.localeCompare(b.name))
  const categories = Object.groupBy(entries, entry => entry.meta.category)
  // VitePress local search indexes Markdown files on disk, including each component's attributes.
  const pages = 'docs/components'
  const data = 'docs/public/design-data'
  const downloads = data + '/components'
  const suffix = '.generated.md'
  prepareDirectory(pages, suffix, declarations)
  prepareDirectory(data, '.json', {})
  prepareDirectory(downloads, '.json', declarations)

  const sidebar = []
  const sections = [`**${entries.length} declarations** for [USWDS ${version}](https://github.com/uswds/uswds/releases/tag/v${version}). [How to read the JSON](/design-data#read-the-schema)`]

  for (const category of Object.keys(categories).sort()) {
    const title = category[0].toUpperCase() + category.slice(1).replaceAll('-', ' ')
    sections.push(`## ${title} {#category-${category}}`)
    for (const entry of categories[category]) {
      const { name, displayName, description, meta, $id } = entry
      const link = '/components/' + name
      sidebar.push({ text: displayName, link })
      writeFileSync(`${downloads}/${name}.json`, JSON.stringify(entry, null, 2) + '\n')
      const warning = name === 'input-mask' || name === 'validation'
        ? entry.documentBlocks.find(block => block.type === 'guideline').content
        : undefined
      writeFileSync(`${pages}/${name}${suffix}`, componentPage(entry, { version, declarations, warning }))
      sections.push(`### [${displayName}](${link}) {#${name}}`)
      const badge = entry.implementations ? '' : ' <Badge type="info" text="Guidance only" />'
      sections.push(`\`${name}\` · ${description}${badge}`)
      if (warning) sections.push(warning)
      sections.push(`<a href="${new URL($id).pathname}" download aria-label="Download JSON for ${displayName}">Download JSON</a> · [USWDS guidance](${meta.documentationUrl})`)
    }
  }

  sidebar.sort((a, b) => a.text.localeCompare(b.text, 'en'))
  writeFileSync('docs/.vitepress/component-sidebar.generated.json', JSON.stringify(sidebar))
  writeFileSync('docs/.vitepress/components.generated.md', sections.join('\n\n') + '\n')
}
