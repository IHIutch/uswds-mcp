import { writeFileSync } from 'node:fs'

export function writeComponentCatalog(version, declarations) {
  const entries = Object.values(declarations).sort((a, b) => a.name.localeCompare(b.name))
  const categories = Object.groupBy(entries, entry => entry.meta.category)
  const sections = [`**${entries.length} declarations** for [USWDS ${version}](https://github.com/uswds/uswds/releases/tag/v${version}). [How to read the JSON](/design-data#read-the-schema)`]

  for (const category of Object.keys(categories).sort()) {
    const title = category[0].toUpperCase() + category.slice(1).replaceAll('-', ' ')
    sections.push(`## ${title} {#category-${category}}`)
    for (const entry of categories[category]) {
      const { name, displayName, description, meta, $id } = entry
      // Local search indexes each heading. Keep deep links stable when display names change.
      sections.push(`### ${displayName} {#${name}}`)
      const badge = entry.implementations ? '' : ' <Badge type="info" text="Guidance only" />'
      sections.push(`\`${name}\` · ${description}${badge}`)
      if (name === 'input-mask' || name === 'validation')
        sections.push(entry.documentBlocks.find(block => block.type === 'guideline').content)
      sections.push(`<a href="${new URL($id).pathname}" download aria-label="Download JSON for ${displayName}">Download JSON</a> · [USWDS guidance](${meta.documentationUrl})`)
    }
  }

  writeFileSync('docs/.vitepress/components.generated.md', sections.join('\n\n') + '\n')
}
