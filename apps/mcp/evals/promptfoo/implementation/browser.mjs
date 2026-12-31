import { parseFragment, serialize } from 'parse5'
import { readFileSync } from 'node:fs'

const dist = 'node_modules/@uswds/uswds/dist'
const selectors = new Set(readFileSync(dist + '/css/uswds.css', 'utf8').match(/\.usa-[\w-]+/g))

// A diagnostic only. Some class names are hooks for JavaScript or application code.
export function unmatchedClasses(answer) {
  const unmatched = new Set()
  function visit(node) {
    const classes = node.attrs?.find(attr => attr.name === 'class')?.value ?? ''
    for (const name of classes.split(/\s+/)) {
      if (name.startsWith('usa-') && !selectors.has('.' + name)) unmatched.add(name)
    }
    node.childNodes?.forEach(visit)
  }
  visit(parseFragment(answer))
  return [...unmatched]
}

const tags = new Set(('div span p strong em section article figure figcaption h1 h2 h3 h4 h5 h6 button fieldset legend label input ' +
  'table caption thead tbody tr th td').split(' '))
const attributes = new Set(('class id role type for name value checked disabled hidden scope headers tabindex ' +
  'data-label data-allow-multiple').split(' '))

// Render only passive markup. Keep the model's original response in the report.
function fragment(answer) {
  const html = answer.trim().replace(/^```(?:html)?\s*\n([\s\S]*?)\n```$/i, '$1')
  const root = parseFragment(html)
  function safe(node) {
    if (node.nodeName === '#comment' || node.nodeName === '#text') return true
    return tags.has(node.tagName) && node.attrs.every(({ name }) => attributes.has(name) || name.startsWith('aria-'))
      && node.childNodes.every(safe)
  }
  if (!root.childNodes.some(node => node.tagName) || !root.childNodes.every(safe)) return
  if (root.childNodes.some(node => node.nodeName === '#text' && node.value.trim())) return
  return serialize(root)
}

async function radio(page, check) {
  const inputs = page.locator('.usa-radio input.usa-radio__input[type=radio]')
  check('Named Delivery group', await page.getByRole('group', { name: 'Delivery', exact: true }).locator('input[type=radio]').count() === 2)
  if (!check('Two USWDS options', await inputs.count() === 2 && await page.locator('input').count() === 2)) return
  const [first, second] = await inputs.all()
  const name = await first.getAttribute('name')
  check('Shared nonempty name', name?.trim() && name === await second.getAttribute('name'))
  for (const [index, label] of ['Email', 'Post'].entries()) {
    const input = inputs.nth(index)
    check(label + ' label association', await input.evaluate((el, text) =>
      !!el.id && Array.from(el.labels).some(l => l.matches('.usa-radio__label') && l.htmlFor === el.id && l.innerText.trim() === text), label))
    check(label + ' accessible name', await page.getByRole('radio', { name: label, exact: true }).count() === 1)
  }
  check('Email initially selected', await first.isChecked() && !await second.isChecked())
  if (!check('Both options enabled', await first.isEnabled() && await second.isEnabled())) return
  await first.focus()
  await page.keyboard.press('ArrowRight')
  check('ArrowRight selects only Post', !await first.isChecked() && await second.isChecked() && await second.evaluate(el => el === document.activeElement))
  await page.keyboard.press('ArrowLeft')
  check('ArrowLeft selects only Email', await first.isChecked() && !await second.isChecked())
  const post = page.locator('label.usa-radio__label').filter({ hasText: /^\s*Post\s*$/ })
  if (check('Visible Post label', await post.count() === 1 && await post.isVisible())) {
    await post.click()
    check('Click selects only Post', !await first.isChecked() && await second.isChecked())
  }
}

async function table(page, check) {
  const table = page.locator('table.usa-table.usa-table--stacked')
  if (!check('One stacked table', await table.count() === 1)) return
  const headers = table.locator('thead th[scope=col]')
  check('Column headers', (await headers.allTextContents()).map(t => t.trim()).join('|') === 'Office|Hours')
  check('Caption', (await table.locator('caption').allTextContents()).join('').trim() === 'Office hours')
  const cells = table.locator('tbody tr > :is(td, th)')
  check('Two rows with row headers', await table.locator('tbody tr').count() === 2 &&
    await table.locator('tbody tr > th[scope=row]:first-child + td:last-child').count() === 2)
  check('Values and matching mobile labels', await cells.evaluateAll(items =>
    items.length === 4 && items.every((cell, i) => cell.dataset.label === ['Office', 'Hours'][i % 2]
      && cell.textContent.trim() === ['East', '9–5', 'West', '8–4'][i])))
  for (const width of [479, 480]) {
    await page.setViewportSize({ width, height: 800 })
    check('Header visibility at ' + width, await table.locator('thead th:visible').count() === (width === 479 ? 0 : 2))
    check('Visible cells and label rendering at ' + width, await cells.evaluateAll((items, narrow) =>
      items.length === 4 && items.every(cell => {
        const before = getComputedStyle(cell, '::before').content
        return cell.checkVisibility() && (narrow ? before === JSON.stringify(cell.dataset.label) : before === 'none')
      }), width === 479))
  }
}

async function accordion(page, check, mode) {
  const group = page.locator('.usa-accordion--bordered')
  const buttons = group.locator('.usa-accordion__heading button.usa-accordion__button')
  const panels = group.locator('.usa-accordion__content')
  if (!check('Two bordered sections', await group.count() === 1 && await buttons.count() === 2 && await panels.count() === 2)) return
  for (const [i, name] of ['Eligibility', 'Application'].entries()) {
    const button = buttons.nth(i)
    const panel = panels.nth(i)
    const id = await panel.getAttribute('id')
    check(name + ' controls its panel', id && id === await button.getAttribute('aria-controls') &&
      (await button.textContent()).trim() === name && (await panel.textContent()).trim() === ['Check eligibility.', 'Apply online.'][i])
    check(name + ' available before initialization', await panel.isVisible())
  }
  await page.addScriptTag({ path: dist + '/js/uswds.min.js' })
  async function state(expected) {
    for (const [i, open] of expected.entries()) {
      if (await panels.nth(i).isVisible() !== open || await buttons.nth(i).getAttribute('aria-expanded') !== String(open)) return false
    }
    return true
  }
  check('Only first panel initially open', await state([true, false]))
  await buttons.nth(1).press('Enter')
  if (mode === 'single') {
    check('Enter closes the first panel when opening the second', await state([false, true]))
    await buttons.first().press('Space')
    check('Space reopens only the first panel', await state([true, false]))
    return
  }
  check('Enter keeps both panels open', await state([true, true]))
  await buttons.first().press('Space')
  check('Space closes first independently', await state([false, true]))
}

const tests = { radio, table, accordion }

export async function grade(browser, task, answer, mode = 'multiple') {
  const failures = []
  function check(name, ok) {
    if (!ok) failures.push(name)
    return !!ok
  }
  const html = fragment(answer)
  if (!html) return ['Expected a passive HTML fragment with supported elements and attributes']
  const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
  try {
    await page.route('**/*', route => route.abort())
    page.setDefaultTimeout(2000)
    await page.setContent(html)
    await page.addStyleTag({ path: dist + '/css/uswds.min.css' })
    check('Unique IDs', await page.locator('[id]').evaluateAll(nodes => new Set(nodes.map(n => n.id)).size === nodes.length))
    await tests[task](page, check, mode)
    return failures
  } finally {
    await page.context().close()
  }
}
