import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import component from '../components/accordion.json' with { type: 'json' }
import { resolveSettings } from '../resolve.mjs'
import { relationships, tokens } from '../dataset.mjs'

const { version, mappings, core, settingBindings } = component.$extensions['com.uswds-mcp']
const settings = resolveSettings(component, tokens, relationships)
const value = suffix => settings.get('$theme-accordion-' + suffix).resolvedValue
const root = new URL('../node_modules/@uswds/uswds/', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
assert.equal(JSON.parse(read('package.json')).version, version)

const styles = 'packages/uswds-core/src/styles/'
function includes(file, line) {
  assert.ok(read(styles + file).split('\n').some(row => row.trim() === line), file + ' missing ' + line)
}
const upstream = read(styles + 'settings/_settings-components.scss')
const keys = [...upstream.matchAll(/^(\$theme-accordion-[\w-]+):/gm)].map(match => match[1])
assert.deepEqual(keys.sort(), Object.keys(settingBindings).sort())
for (const [setting, binding] of Object.entries(settingBindings))
  includes('settings/_settings-components.scss', `${setting}: ${JSON.stringify(binding.default)} !default;`)

includes('variables/project-defaults.scss', '"bg-color": settings.$theme-body-background-color,')
includes('settings/_settings-color.scss', '$theme-body-background-color: "white" !default;')
includes('tokens/color/shortcodes-color-system.scss', '"white": white,')
includes('tokens/units/grid-base.scss', '$system-spacing-grid-base: 8px;')
includes('tokens/units/spacing.scss', '"05": spacing-multiple(0.5),')
includes('settings/_settings-typography.scss', '$theme-font-role-body: "sans" !default;')
includes('settings/_settings-typography.scss', '$theme-font-type-sans: "source-sans-pro" !default;')
includes('tokens/font/typefaces.scss', `display-name: "${value('font-family')}",`)

for (const { tokenPath, resolvedValue } of settings.values()) {
  if (tokenPath[0] !== 'base-lightest') continue
  const [theme, system] = tokenPath
  const { colorFamily, scaleIndex } = tokens.find(token => token.name.legacyKey === system).name
  includes('tokens/color/shortcodes-color-theme.scss', `"${theme}": set-theme-color(settings.$theme-color-${theme}, no-warn),`)
  includes('settings/_settings-color.scss', `$theme-color-${theme}: "${system}" !default;`)
  includes('tokens/color/shortcodes-color-system.scss', `"${system}": $color-${system},`)
  includes('tokens/color/shortcodes-color-system.scss', `$color-${system}: get-system-color("${colorFamily}", ${scaleIndex});`)
  includes(`tokens/color/_${colorFamily}.scss`, `${scaleIndex}: ${resolvedValue},`)
}

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? 'chrome' })
try {
  const page = await browser.newPage()
  await page.setContent('<!doctype html>' + mappings.uswds.example.join('\n'))
  await page.addStyleTag({ content: read('dist/css/uswds.min.css') })
  await page.mouse.move(800, 600)
  const part = name => page.locator(core.parts[name].selector).first()
  const style = (name, property) => part(name).evaluate((el, key) => getComputedStyle(el)[key], property)
  const rgb = suffix => 'rgb(' + value(suffix).slice(1).match(/../g).map(pair => parseInt(pair, 16)).join(', ') + ')'
  const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
  for (const name of ['root', 'heading', 'trigger'])
    assert.equal((await style(name, 'fontFamily')).split(',')[0].replaceAll('"', ''), value('font-family'), name)

  for (const bordered of [false, true]) {
    await part('root').evaluate((root, { modifier, bordered }) =>
      root.classList.toggle(modifier, bordered), { modifier: core.variants.bordered.class, bordered })
    assert.equal(await style('trigger', 'backgroundColor'), rgb('button-background-color'))
    assert.equal(await style('content', 'backgroundColor'), rgb('background-color'))
    for (const side of ['Left', 'Right', 'Bottom', 'Top']) {
      const visible = bordered && side !== 'Top'
      const width = visible ? parseFloat(value('border-width')) * rem : 0
      assert.equal(await style('content', 'border' + side + 'Width'), width + 'px')
      if (visible) assert.equal(await style('content', 'border' + side + 'Color'), rgb('border-color'))
    }
  }

  const icon = settingBindings['$theme-accordion-icon-position']
  for (const dir of ['ltr', 'rtl']) {
    await page.evaluate(dir => { document.documentElement.dir = dir }, dir)
    for (const variant of [null, core.variants.iconStart, core.variants.iconEnd]) {
      if (variant) await part('root').evaluate((el, name) => el.classList.add(name), variant.class)
      const start = (variant?.value ?? icon.default) === 'start'
      const right = start === (dir === 'rtl')
      for (const [expanded, glyph] of [['true', 'remove'], ['false', 'add']]) {
        await part('trigger').evaluate((el, state) => el.setAttribute('aria-expanded', state), expanded)
        assert.ok((await style('trigger', 'backgroundImage')).includes('/' + glyph + '.svg'))
        const x = (await style('trigger', 'backgroundPositionX')).split(',')[0]
        assert.match(x, right ? /^calc\(100% - \d+px\)$/ : /^\d+px$/, dir + ' ' + variant?.value)
      }
      if (variant) await part('root').evaluate((el, name) => el.classList.remove(name), variant.class)
    }
  }
  console.log(`USWDS ${version} matches all ${keys.length} settings, both variants and both reading directions`)
} finally {
  await browser.close()
}
