import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { components as declarations } from 'uswds-design-data/components'
import Twig from 'twig'
import { accordionData, accordionSettings, writeAccordion } from './write-accordion.mjs'
import { writeComponentCatalog } from './write-component-catalog.mjs'

const read = path => readFileSync(`node_modules/@uswds/uswds/${path}`, 'utf8')
const { version } = JSON.parse(read('package.json'))
const core = 'packages/uswds-core/src'
const defaults = `${core}/styles/settings/_settings-components.scss`
const sass = read(defaults)

const examples = {
  banner: {
    default: 'English .gov banner.',
    'lang-es': 'Spanish .gov banner.',
    mil: 'English .mil banner.',
    'mil-lang-es': 'Spanish .mil banner.',
  },
  modal: {
    default: 'Standard dismissible dialog.',
    large: 'Wide dialog.',
    'forced-action': 'Require an explicit choice to dismiss the dialog.',
  },
  accordion: accordionData.exampleDescriptions,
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
  button: {
    default: 'Native button and example states.',
    links: 'Links styled as buttons.',
    secondary: 'Secondary action.',
    base: 'Neutral base color.',
    'accent-cool': 'Cool accent color.',
    'accent-warm': 'Warm accent color.',
    big: 'Large button.',
    outline: 'Outlined button.',
    'outline-inverse': 'Outlined button on a dark background.',
    unstyled: 'Button without the default button styling.',
  },
  breadcrumb: {
    default: 'Full breadcrumb trail.',
    truncate: 'Truncate long labels.',
  },
  card: {
    default: 'Group of cards.',
    flag: 'Place media beside the content.',
    media: 'Cards with images and different media treatments.',
  },
  'text-input': {
    default: 'Single-line text field with an explicit label.',
    error: 'Field linked to its error message.',
    success: 'Field with success styling.',
    disabled: 'Natively disabled field.',
    'aria-disabled': 'Field marked aria-disabled.',
  },
  radio: {
    default: 'Single-choice fieldset.',
    tile: 'Larger selectable tiles with an optional description.',
  },
  checkbox: {
    default: 'Group of native checkboxes.',
    tile: 'Tile inputs with an optional label description.',
  },
}

const spacing = { type: 'spacing-unit', tokenFamilies: ['USWDS spacing units'] }
const color = { type: 'color-token', tokenFamilies: ['theme color (primary)', 'system color (blue-60v)'] }
const radius = { type: 'radius', tokenFamilies: ['USWDS radius tokens'] }
const width = { type: 'spacing-unit', tokenFamilies: ['USWDS named widths'] }
const accordionTypes = {
  spacing, color,
  family: { type: 'font-family', tokenFamilies: ['USWDS font family tokens'] },
  position: { type: 'string', tokenFamilies: [] },
}
const definitions = {
  '$theme-banner-background-color': { ...color, target: 'banner background' },
  '$theme-modal-border-radius': { ...radius, target: 'dialog corners' },
  '$theme-modal-default-max-width': { ...width, target: 'default dialog width' },
  '$theme-modal-lg-max-width': { ...width, target: 'large dialog width' },
  '$theme-modal-lg-content-max-width': { ...width, target: 'large dialog content width' },
  '$theme-input-state-border-width': { ...spacing, target: 'error and success border' },
  '$theme-input-tile-border-radius': { ...radius, target: 'radio tile corners' },
  '$theme-button-border-radius': { ...radius, target: 'button corners' },
  '$theme-button-icon-gap': { ...spacing, target: 'space between icon and label' },
  '$theme-breadcrumb-padding-top': { ...spacing, target: 'top padding' },
  '$theme-breadcrumb-padding-bottom': { ...spacing, target: 'bottom padding' },
  '$theme-breadcrumb-separator-color': { ...color, target: 'separator color' },
  '$theme-card-border-color': { ...color, target: 'container border' },
  '$theme-card-border-radius': { ...radius, target: 'container corners' },
  '$theme-card-gap': { ...spacing, target: 'space between cards' },
  ...Object.fromEntries(Object.entries(accordionData.settingBindings).map(([name, { kind, ...binding }]) =>
    [name, { ...accordionTypes[kind], ...binding }])),
  '$theme-alert-padding-x': { ...spacing, target: 'horizontal body padding' },
  '$theme-checkbox-border-radius': { ...radius, target: 'checkbox corners' },
}

function generate(name, variants) {
  const pkg = name === 'text-input' ? 'input' : name
  const base = `packages/usa-${pkg}/src`
  const template = `${base}/usa-${pkg}.twig`
  const styles = `${base}/styles/_usa-${pkg}.scss`
  const sources = { template, styles, defaults }
  if (['button', 'modal', 'banner', 'accordion'].includes(name)) sources.behavior = `${base}/index.js`
  if (name === 'accordion' || name === 'banner') {
    sources.toggle = `${core}/js/utils/toggle.js`
  }

  const examples = Object.entries(variants).map(([id, description]) => {
    let path = template
    let fixture = null
    let args
    if (name === 'text-input') {
      args = { state: id }
    } else if (name === 'checkbox' || name === 'radio') {
      if (id === 'tile') path = `${base}/usa-${pkg}--tile.twig`
      args = { disabled_state: 'none', indeterminate_state: false }
    } else if (name === 'button' && id === 'links') {
      path = `${base}/usa-button--links/usa-button--links.twig`
      args = { modifier: '', text: 'Link styled as button', is_demo: true }
    } else {
      const suffix = id === 'default' ? '' : name === 'breadcrumb' ? '--truncate' : `~${id}`
      fixture = `${base}/content/usa-${name}${suffix}.json`
      args = JSON.parse(read(fixture))
      // Button stories inherit these defaults before applying fixture overrides.
      if (name === 'button') args = { type: 'button', is_demo: true, ...args }
      if (name === 'breadcrumb') Object.assign(args, { placeholder_link: '#', aria_label: 'Breadcrumbs' })
    }
    if (path !== template) sources[id] = path
    let html = Twig.twig({ data: read(path), rethrow: true }).render(args)
    if (name === 'text-input') {
      // The pinned template pairs each input with a separate textarea demo.
      const field = html.match(/^[\s\S]*?<input\b[^>]*>(?:<\/div>)?/)
      if (!field || !html.slice(field[0].length).includes('<textarea')) throw new Error('Unexpected input template')
      html = field[0]
    }
    return { id, description, template: path, fixture, html }
  })

  const settings = []
  const unsupported = []
  const stylesheet = read(styles)
  for (const [, key, value] of sass.matchAll(/^(\$theme-[\w-]+):\s*(.+?)\s+!default;/gm)) {
    if (pkg === 'input' || pkg === 'radio') {
      if (!key.startsWith('$theme-input-') || !stylesheet.includes(key)) continue
    } else if (!key.startsWith(`$theme-${name}-`)) continue
    if (!definitions[key]) unsupported.push(key)
    else {
      if (!stylesheet.includes(key)) throw new Error(`Missing style for ${key}`)
      settings.push({ name: key, ...definitions[key], default: JSON.parse(value) })
    }
  }
  return { sources, examples, settings, unsupported }
}

const components = Object.fromEntries(Object.entries(examples).map(([name, variants]) => [name, generate(name, variants)]))
components.accordion.settings = accordionSettings(components.accordion.settings)
const count = Object.values(components).reduce((sum, record) => sum + record.settings.length, 0)
if (count !== Object.keys(definitions).length) throw new Error('Unexpected USWDS settings')
// Reports must be able to name packages we don't support yet.
const feedbackComponents = readdirSync('node_modules/@uswds/uswds/packages')
  .filter(name => name.startsWith('usa-'))
  .map(name => name === 'usa-input' ? 'text-input' : name.slice(4))
  .sort()
writeFileSync('src/catalog.json', JSON.stringify({ version, components, feedbackComponents }, null, 2) + '\n')
// The Worker and the static downloads share the same validated declarations.
const downloads = 'docs/public/design-data/components'
mkdirSync(downloads, { recursive: true })
for (const file of readdirSync(downloads))
  if (file.endsWith('.json') && !Object.hasOwn(declarations, file.slice(0, -5)))
    unlinkSync(`${downloads}/${file}`)
for (const component of Object.values(declarations))
  writeFileSync(`${downloads}/${component.name}.json`, JSON.stringify(component, null, 2) + '\n')
writeFileSync('src/declarations.generated.json', JSON.stringify(declarations) + '\n')
writeAccordion(version, components.accordion)
writeComponentCatalog(version, declarations)
