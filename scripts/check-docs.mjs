import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { chromium } from 'playwright-core'

const root = resolve('docs/.vitepress/dist')
const catalog = JSON.parse(readFileSync('src/catalog.json', 'utf8'))
const origin = 'https://docs.test'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  // Exercise the built site without a network connection or a listening server.
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    const path = resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''))
    if (url.origin !== origin || !path.startsWith(root + sep) || !existsSync(path)) {
      errors.push(url.href)
      return route.abort()
    }
    return route.fulfill({ path })
  })
  await page.goto(origin)
  await page.getByText('Apply fix', { exact: false }).click()
  await page.locator('.diagnostic .ok').waitFor()
  await page.locator('.DocSearch-Button').click()
  await page.locator('#localsearch-input').fill('accordion')
  await page.locator('.results a[href*="/components/accordion"]').first().click()
  await page.locator('.demo select').selectOption('bordered')
  const frame = page.frameLocator('iframe[title="Accordion bordered"]')
  const trigger = frame.locator('.usa-accordion__button').first()
  await trigger.press('Enter')
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
  await page.locator('.demo a').click()
  await page.getByText('Static checks passed').waitFor()
  assert.match(await page.locator('#markup').inputValue(), /usa-accordion--bordered/)
  await page.locator('.lab label select').first().selectOption('button')
  await page.locator('#markup').fill('<button class="usa-button">Save</button><img src="https://outside.test/private"><script>throw Error("executed")</script>')
  await page.getByRole('button', { name: 'Check HTML' }).click()
  await page.getByText('button.parts.root.attributes.type.required').waitFor()
  await page.locator('#markup').fill('<button class="usa-button" type="button">Save</button>')
  await page.getByRole('button', { name: 'Check HTML' }).click()
  await page.getByText('Static checks passed').waitFor()
  await page.setViewportSize({ width: 375, height: 812 })
  for (const path of ['/', '/guide.html', '/tools.html', '/playground.html', '/about.html', '/components/',
    ...Object.keys(catalog.components).map(id => '/components/' + id + '.html')]) {
    await page.goto(origin + path)
    assert.ok(await page.locator('h1').first().textContent())
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path)
    const component = path.match(/^\/components\/(.+)\.html$/)?.[1]
    if (!component) continue
    const examples = catalog.components[component].examples
    assert.equal(await page.locator('.demo option').count(), examples.length)
    for (const { id } of examples) {
      await page.locator('.demo select').selectOption(id)
      await page.frameLocator(`iframe[src="/uswds/${component}-${id}.html"]`).locator('body > :first-child').waitFor({ state: 'attached' })
    }
  }
  assert.deepEqual(errors, [])
  console.log('Docs passed: navigation, examples, local validation, mobile layout and offline assets.')
} finally {
  await browser.close()
}
