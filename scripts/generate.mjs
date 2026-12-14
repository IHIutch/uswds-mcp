import { readFileSync, writeFileSync } from 'node:fs'
import Twig from 'twig'

const read = path => readFileSync(`node_modules/@uswds/uswds/${path}`, 'utf8')
const { version } = JSON.parse(read('package.json'))
const base = 'packages/usa-accordion/src'
const template = `${base}/usa-accordion.twig`
const accordion = Twig.twig({ data: read(template) })
const variants = {
  default: 'Opening a panel closes its siblings.',
  bordered: 'Add a border around each panel.',
  multiselectable: 'Allow multiple panels to stay open.',
}

const examples = Object.entries(variants).map(([id, description]) => {
  const suffix = id === 'default' ? '' : `~${id}`
  const fixture = `${base}/content/usa-accordion${suffix}.json`
  const html = accordion.render(JSON.parse(read(fixture)))
  return { id, description, fixture, html }
})

// Keep the theme builder's four setting families, but use upstream Sass defaults
// (including numeric 0.5 rather than the form's "05" spacing key).
const core = 'packages/uswds-core/src'
const sources = {
  template,
  behavior: `${base}/index.js`,
  toggle: `${core}/js/utils/toggle.js`,
  styles: `${base}/styles/_usa-accordion.scss`,
  defaults: `${core}/styles/settings/_settings-components.scss`,
}
const color = {
  type: 'color-token',
  tokenFamilies: ['theme color (primary)', 'system color (blue-60v)'],
}
const definitions = {
  '$theme-accordion-background-color': { ...color, target: 'panel background' },
  '$theme-accordion-border-color': { ...color, target: 'bordered panel border' },
  '$theme-accordion-border-width': { type: 'spacing-unit', target: 'bordered panel border', tokenFamilies: ['USWDS spacing units'] },
  '$theme-accordion-button-background-color': { ...color, target: 'button background' },
}
const defaults = read(sources.defaults)
const styles = read(sources.styles)
const settings = []
const unsupported = []
for (const [, name, value] of defaults.matchAll(/^(\$theme-accordion-[\w-]+):\s*(.+?)\s+!default;/gm)) {
  if (!definitions[name]) {
    unsupported.push(name)
    continue
  }
  if (!styles.includes(name)) throw new Error(`Missing accordion style for ${name}`)
  settings.push({ name, ...definitions[name], default: JSON.parse(value) })
}
if (settings.length !== Object.keys(definitions).length) throw new Error('Unexpected USWDS accordion settings')

const record = { version, sources, examples, settings, unsupported }
writeFileSync('src/accordion.json', JSON.stringify(record, null, 2) + '\n')
