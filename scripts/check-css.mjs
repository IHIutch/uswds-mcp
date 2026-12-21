import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import component from '../components/accordion.json' with { type: 'json' }
import { resolveSettings } from '../colors.mjs'
import { relationships, tokens } from '../dataset.mjs'

const { version, mappings, core, settingBindings } = component.$extensions['com.uswds-mcp']
const colors = resolveSettings(component, tokens, relationships)
const root = new URL('../node_modules/@uswds/uswds/', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
assert.equal(JSON.parse(read('package.json')).version, version)

const styles = 'packages/uswds-core/src/styles/'
function includes(file, line) {
  assert.ok(read(styles + file).split('\n').some(row => row.trim() === line), file + ' missing ' + line)
}
for (const [setting, { tokenPath, resolvedValue }] of colors) {
  const [theme, system] = tokenPath
  const { colorFamily, scaleIndex } = tokens.find(token => token.name.legacyKey === system).name
  includes('settings/_settings-components.scss', `${setting}: "${theme}" !default;`)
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
  for (const bordered of [false, true]) {
    await page.locator(core.parts.root.selector).evaluate((root, { modifier, bordered }) =>
      root.classList.toggle(modifier, bordered), { modifier: core.variants.bordered.class, bordered })
    for (const [setting, { resolvedValue }] of colors) {
      const { part, attribute, when } = settingBindings[setting]
      const element = page.locator(core.parts[part].selector).first()
      const expected = await page.evaluate(value => {
        const probe = document.createElement('span')
        probe.style.color = value
        document.body.append(probe)
        const rgb = getComputedStyle(probe).color
        probe.remove()
        return rgb
      }, resolvedValue)
      if (attribute === 'background') {
        assert.equal(await element.evaluate(el => getComputedStyle(el).backgroundColor), expected, setting)
      } else {
        assert.equal(attribute, 'border')
        assert.deepEqual(when, { bordered: true })
        for (const side of ['left', 'right', 'bottom']) {
          const [width, color] = await element.evaluate((el, side) => {
            const style = getComputedStyle(el)
            return [parseFloat(style.getPropertyValue('border-' + side + '-width')),
              style.getPropertyValue('border-' + side + '-color')]
          }, side)
          assert.equal(width > 0, bordered, setting + ' ' + side + ' visibility')
          if (bordered) assert.equal(color, expected, setting + ' ' + side)
        }
      }
    }
    console.log(`USWDS ${version} Sass and computed CSS match (bordered=${bordered})`)
  }
} finally {
  await browser.close()
}
