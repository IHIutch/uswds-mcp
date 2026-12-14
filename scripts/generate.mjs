import { readFileSync, writeFileSync } from 'node:fs'
import Twig from 'twig'

const read = path => readFileSync(`node_modules/@uswds/uswds/${path}`, 'utf8')
const { version } = JSON.parse(read('package.json'))
const core = 'packages/uswds-core/src'
const defaults = `${core}/styles/settings/_settings-components.scss`
const sass = read(defaults)

const examples = {
  accordion: {
    default: 'Opening a panel closes its siblings.',
    bordered: 'Add a border around each panel.',
    multiselectable: 'Allow multiple panels to stay open.',
    'icon-start': 'Place icons at the start of the button.',
    'icon-end': 'Place icons at the end of the button.',
  },
  alert: {
    default: 'Plain message without a heading.',
    info: 'Informational message.',
    success: 'Successful outcome.',
    warning: 'Warning message.',
    error: 'Error message with an alert role.',
    emergency: 'Emergency message with an alert role.',
    slim: 'Compact informational message.',
    'no-icon': 'Informational message without an icon.',
    'no-header': 'Informational message without a heading.',
  },
  checkbox: {
    default: 'Group of native checkboxes.',
    tile: 'Tile inputs with an optional label description.',
  },
}

const spacing = { type: 'spacing-unit', tokenFamilies: ['USWDS spacing units'] }
const color = { type: 'color-token', tokenFamilies: ['theme color (primary)', 'system color (blue-60v)'] }
const definitions = {
  '$theme-accordion-background-color': { ...color, target: 'panel background' },
  '$theme-accordion-border-color': { ...color, target: 'bordered panel border' },
  '$theme-accordion-border-width': { ...spacing, target: 'bordered panel border' },
  '$theme-accordion-button-background-color': { ...color, target: 'button background' },
  '$theme-alert-padding-x': { ...spacing, target: 'horizontal body padding' },
  '$theme-checkbox-border-radius': { type: 'radius', target: 'checkbox corners', tokenFamilies: ['USWDS radius tokens'] },
}

function generate(name, variants) {
  const base = `packages/usa-${name}/src`
  const template = `${base}/usa-${name}.twig`
  const styles = `${base}/styles/_usa-${name}.scss`
  const sources = { template, styles, defaults }
  if (name === 'accordion') {
    sources.behavior = `${base}/index.js`
    sources.toggle = `${core}/js/utils/toggle.js`
  }

  const examples = Object.entries(variants).map(([id, description]) => {
    // Checkbox stories use standalone templates instead of per-variant JSON.
    const path = id === 'tile' ? `${base}/usa-checkbox--tile.twig` : template
    const suffix = id === 'default' ? '' : `~${id}`
    const fixture = name === 'checkbox' ? null : `${base}/content/usa-${name}${suffix}.json`
    const args = fixture ? JSON.parse(read(fixture)) : { disabled_state: 'none', indeterminate_state: false }
    const html = Twig.twig({ data: read(path) }).render(args)
    return { id, description, template: path, fixture, html }
  })

  const settings = []
  const unsupported = []
  const stylesheet = read(styles)
  for (const [, key, value] of sass.matchAll(/^(\$theme-[\w-]+):\s*(.+?)\s+!default;/gm)) {
    if (!key.startsWith(`$theme-${name}-`)) continue
    if (!definitions[key]) unsupported.push(key)
    else {
      if (!stylesheet.includes(key)) throw new Error(`Missing style for ${key}`)
      settings.push({ name: key, ...definitions[key], default: JSON.parse(value) })
    }
  }
  return { sources, examples, settings, unsupported }
}

const components = Object.fromEntries(Object.entries(examples).map(([name, variants]) => [name, generate(name, variants)]))
const count = Object.values(components).reduce((sum, record) => sum + record.settings.length, 0)
if (count !== Object.keys(definitions).length) throw new Error('Unexpected USWDS settings')
writeFileSync('src/catalog.json', JSON.stringify({ version, components }, null, 2) + '\n')
