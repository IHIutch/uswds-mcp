import assert from 'node:assert/strict'
import test from 'node:test'
import { checkValidation } from '../scripts/check-validation.mjs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { decodeSessionId } from '@posthog/mcp'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { chromium } from 'playwright-core'
import Twig from 'twig'
import { components as declarations } from 'uswds-design-data/components'
import declaration from '../docs/public/design-data/accordion.json' with { type: 'json' }

const { core, activation } = declaration.$extensions['com.uswds-mcp']

function isPresent({ presentWhen }, states, options = {}) {
  return (presentWhen.states ?? []).every(state => states.includes(state))
    && Object.entries(presentWhen.options ?? {}).every(([key, value]) =>
      Array.isArray(value) ? value.includes(options[key]) : value === options[key])
}

test('discover and use USWDS examples over Streamable HTTP', async t => {
  let endpoint = process.env.MCP_URL
  if (!endpoint) {
    const { createServer } = await import('vite')
    // Test mode disables Worker analytics even when local bindings contain a real token.
    const server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
    t.after(() => server.close())
    await server.listen()
    endpoint = new URL('/mcp', server.resolvedUrls.local[0])
    await t.test('v2 discovers and reads the plain declarations with one read-only tool', async t => {
      const client = new Client({ name: 'design-data', version: '1' })
      await client.connect(new StreamableHTTPClientTransport(new URL('/mcp/v2', endpoint)))
      t.after(() => client.close())
      const { tools } = await client.listTools()
      assert.deepEqual(tools.map(tool => tool.name), ['get_component'])
      const get = component => client.callTool({ name: 'get_component', arguments: { component } })
      assert.equal(tools[0].annotations.readOnlyHint, true)
      assert.deepEqual(tools[0].inputSchema.properties.component.enum, Object.keys(declarations).sort())
      for (const [name, expected] of Object.entries(declarations)) {
        const result = await get(name)
        assert.deepEqual(result.structuredContent, expected, name)
        assert.deepEqual(JSON.parse(result.content[0].text), expected, name)
      }
      for (const id of ['unknown', 'fieldset', 'constructor', '__proto__', '../accordion']) {
        const result = await get(id)
        assert.equal(result.isError, true, id)
        assert.equal(result.structuredContent, undefined)
      }
    })
  }
  const client = new Client({ name: 'smoke', version: '1' })
  const transport = new StreamableHTTPClientTransport(new URL(endpoint))
  await client.connect(transport)
  t.after(() => client.close())
  if (!process.env.MCP_URL) {
    const identity = decodeSessionId(transport.sessionId)
    assert.equal(identity?.clientName, 'smoke')
    assert.equal(identity?.clientVersion, '1')
  }
  const choices = await checkTools(client)
  // A hosted smoke run must never put a test report into production analytics.
  if (!process.env.MCP_URL) {
    const report = { kind: 'missing', topic: 'component', component: 'date-picker', impact: 'blocked' }
    await t.test('one structured call records feedback without extra client capabilities', async () => {
      const send = args => client.callTool({ name: 'send_feedback', arguments: args })
      assert.ok((await send({ ...report, llm_model: 'gpt-5.4' })).structuredContent.accepted)
      const response = await send(report)
      assert.equal(response.isError, false)
      assert.equal(response.structuredContent.accepted, true)
      assert.equal(response.structuredContent.component, undefined)
      for (const change of [{ approved: true }, { approved: false }, { share: true }, { html: '<private>' },
        { component: 'private-project' }, { toolName: 'send_feedback' }, { kind: 'free text' }]) {
        const response = await send({ ...report, ...change })
        assert.equal(response.isError, true)
        assert.doesNotMatch(JSON.stringify(response), /<private>|private-project|free text/)
      }
    })
  }
  await checkValidation(t, client)

  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage({ offline: true })
  await t.test('checkbox marks match USWDS even when a checked input is indeterminate', async () => {
    const { anatomy } = declarations.checkbox
    const marks = anatomy.find(part => part.name === 'control').contains
    await render(page, '<div class="usa-checkbox"><input type="checkbox" id="choice" class="usa-checkbox__input">' +
      '<label class="usa-checkbox__label" for="choice">Choice</label></div>')
    for (const checked of [false, true]) {
      for (const indeterminate of [false, true]) {
        const image = await page.evaluate(props => {
          Object.assign(document.querySelector('input'), props)
          return getComputedStyle(document.querySelector('label'), '::before').backgroundImage
        }, { checked, indeterminate })
        const states = [indeterminate ? 'indeterminate' : 'determinate']
        if (checked) states.push('checked')
        const visible = marks.filter(name => isPresent(anatomy.find(part => part.name === name), states))
        const expected = image === 'none' ? [] : image.includes('indeterminate') ? ['dash'] : ['checkmark']
        assert.deepEqual(visible, expected, states.join(', '))
      }
    }
  })
  await t.test('header drawer and submenu visibility match stock navigation', async t => {
    const header = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
    t.after(() => header.close())
    const fixture = readFileSync('node_modules/@uswds/uswds/packages/usa-nav/src/test/template.html', 'utf8')
    const selectors = {
      menu: '.usa-menu-btn', navigation: '.usa-nav', close: '.usa-nav__close',
      item: '.usa-nav__primary-item', submenu: '.usa-nav__submenu', search: '.usa-search',
    }
    async function check(hasSearch, ...states) {
      for (const [name, selector] of Object.entries(selectors)) {
        const part = declarations.header.anatomy.find(part => part.name === name)
        const expected = isPresent(part, states, { hasSearch })
        assert.equal(await header.locator(selector).first().isVisible(), expected, name + ' in ' + states)
      }
    }
    for (const [width, hasSearch] of [[1023, true], [1024, true], [1023, false], [1024, false]]) {
      await header.setViewportSize({ width, height: 800 })
      await render(header, fixture, async () => {
        if (!hasSearch) await header.locator(selectors.search).evaluate(form => form.remove())
      })
      const states = []
      if (width < 1024) {
        states.push('mobile-navigation')
        await check(hasSearch, ...states)
        await header.locator(selectors.menu).click()
      }
      await check(hasSearch, ...states, 'navigation-visible')
      await header.locator('.usa-accordion__button').first().click()
      await check(hasSearch, ...states, 'navigation-visible', 'submenu-expanded')
      if (width < 1024) {
        await header.locator(selectors.close).click()
        await check(hasSearch, ...states)
      }
    }
  })
  await t.test('in-page navigation counts headings by their own computed styles', async () => {
    const { anatomy, options } = declarations['in-page-navigation']
    assert.equal(options.minimumHeadingCount.default, 2)
    const one = '<h2>One</h2><h3 style="display:none">Hidden</h3><h3 style="visibility:hidden">Invisible</h3>'
    const two = one + '<h3>Two</h3>'
    const nested = one + '<section hidden><h2>Nested</h2></section>'
    for (const [minimum, headings, states, links] of [
      [undefined, one, ['has-headings'], []],
      [undefined, two, ['visible', 'has-headings'], ['One', 'Two']],
      [undefined, nested, ['visible', 'has-headings'], ['One', 'Nested']],
      [1, one, ['visible', 'has-headings'], ['One']],
      [3, two, ['has-headings'], []],
      [0, '', ['visible'], []],
    ]) {
      const attr = minimum === undefined ? '' : `data-minimum-heading-count="${minimum}"`
      await render(page, `<aside class="usa-in-page-nav" ${attr}></aside><main><h1>Title</h1>${headings}</main>`)
      assert.deepEqual(await page.locator('.usa-in-page-nav__link').allTextContents(), links)
      for (const name of ['heading', 'list', 'link']) {
        const part = anatomy.find(p => p.name === name)
        const expected = isPresent(part, states)
        const element = page.locator('.usa-in-page-nav__' + name).first()
        assert.equal(await element.isVisible(), expected, `${name} at minimum ${minimum ?? 'default'}`)
      }
    }
  })
  await t.test('step indicator labels require both the configured width and enabled labels', async t => {
    const { anatomy } = declarations['step-indicator']
    const label = anatomy.find(part => part.name === 'label')
    assert.deepEqual(label.presentWhen, { states: ['meets-minimum-width'], options: { hasLabels: true } })
    const src = 'node_modules/@uswds/uswds/packages/usa-step-indicator/src'
    const template = Twig.twig({ data: readFileSync(src + '/usa-step-indicator.twig', 'utf8'), rethrow: true })
    const steps = await browser.newPage({ offline: true })
    t.after(() => steps.close())
    for (const variant of ['', '~no-labels']) {
      const fixture = JSON.parse(readFileSync(`${src}/content/usa-step-indicator${variant}.json`, 'utf8'))
      await render(steps, template.render(fixture))
      for (const width of [639, 640]) {
        await steps.setViewportSize({ width, height: 800 })
        const states = width >= 640 ? ['meets-minimum-width'] : []
        const count = isPresent(label, states, { hasLabels: fixture.showLabels }) ? fixture.steps.length : 0
        assert.equal(await steps.locator('.usa-step-indicator__segment-label:visible').count(), count)
        assert.ok(await steps.locator('.usa-step-indicator__heading').isVisible())
      }
    }
  })
  await t.test('pagination links depend on the current page and viewport width', async t => {
    const pager = await browser.newPage({ offline: true })
    t.after(() => pager.close())
    const components = resolve('node_modules/@uswds/uswds/packages')
    const src = components + '/usa-pagination/src'
    const template = Twig.twig({ path: src + '/usa-pagination.twig', namespaces: { components }, async: false, rethrow: true })
    const fixture = JSON.parse(readFileSync(src + '/content/usa-pagination.json', 'utf8'))
    const { items } = fixture.pagination
    for (const current of [1, 2, items]) {
      fixture.pagination.current = current
      await render(pager, template.render(fixture))
      for (const width of [639, 640]) {
        await pager.setViewportSize({ width, height: 800 })
        const states = []
        if (current > 1) states.push('has-previous-page')
        if (current < items) states.push('has-next-page')
        if (width >= 640) states.push('meets-minimum-width')
        for (const name of ['previous', 'next']) {
          const part = declarations.pagination.anatomy.find(part => part.name === name)
          const link = pager.locator('.usa-pagination__' + name + '-page')
          assert.equal(await link.isVisible(), isPresent(part, states), `${name} on page ${current} at ${width}px`)
        }
      }
    }
  })
  await t.test('stacked tables retain header markup while hiding headings below 480px', async t => {
    const row = declarations.table.anatomy.find(part => part.name === 'column-header-row')
    const heading = declarations.table.anatomy.find(part => part.name === 'column-header')
    const table = await browser.newPage({ offline: true })
    t.after(() => table.close())
    const src = 'node_modules/@uswds/uswds/packages/usa-table/src/usa-table--stacked'
    const template = Twig.twig({ data: readFileSync(src + '/usa-table--stacked.twig', 'utf8'), rethrow: true })
    await render(table, template.render({}), () => table.locator('table').evaluate(el => {
      // Remove the example wrapper that forces stacking at all viewport widths.
      el.parentElement.replaceWith(el)
    }))
    for (const variant of ['', 'stacked', 'stacked-header']) {
      await table.locator('table').evaluate((el, name) => {
        el.className = name ? 'usa-table usa-table--' + name : 'usa-table'
      }, variant)
      for (const width of [479, 480]) {
        await table.setViewportSize({ width, height: 800 })
        const states = !variant || width >= 480 ? ['header-visible'] : []
        assert.equal(await table.locator('thead th').count(), 3)
        assert.equal(await table.locator('thead tr').isVisible(), isPresent(row, states))
        assert.equal(await table.locator('thead th:visible').count(), isPresent(heading, states) ? 3 : 0)
      }
    }
  })
  await t.test('the stock time picker treats midnight as an omitted upper bound', async () => {
    const file = 'node_modules/@uswds/uswds/packages/usa-time-picker/src/usa-time-picker.twig'
    const html = Twig.twig({ data: readFileSync(file, 'utf8'), rethrow: true }).render({})
    for (const max of ['00:00', '00:01']) {
      await render(page, html, () => page.locator('.usa-time-picker').evaluate((el, time) => {
        el.dataset.minTime = '00:00'
        el.dataset.maxTime = time
      }, max))
      const choices = page.locator('select option:not([value=""])')
      assert.equal(await choices.count(), max === '00:00' ? 48 : 1)
      assert.equal(await choices.last().getAttribute('value'), max === '00:00' ? '23:30' : '00:00')
    }
  })
  await t.test('accordion content remains visible with CSS and no JavaScript', async () => {
    for (const { html } of core.examples) {
      await page.goto('about:blank')
      await page.setContent(html)
      await page.addStyleTag({ path: 'node_modules/@uswds/uswds/dist/css/uswds.min.css' })
      const panels = page.locator(core.parts.content.selector)
      assert.ok(await panels.count() > 1)
      for (const panel of await panels.all()) assert.ok(await panel.isVisible())
    }
  })
  for (const { id } of choices) {
    const result = await client.callTool({ name: 'get_example', arguments: { component: 'accordion', exampleId: id } })
    const { html, version, fixture, template, setup } = result.structuredContent
    assert.equal(version, '3.14.0')
    assert.match(fixture, /\.json$/)
    assert.match(template, /\.twig$/)
    assert.match(setup.join(' '), /uswds.min.js/)
    assert.equal(html, core.examples.find(example => example.id === id).html)
    await render(page, html)
    const buttons = page.locator('.usa-accordion__button')
    assert.ok(await buttons.count() > 1)
    for (const button of await buttons.all()) {
      const panel = await button.getAttribute('aria-controls')
      assert.equal(await page.locator(`[id="${panel}"]`).count(), 1)
    }
    assert.equal(await page.locator('[data-allow-multiple]').count(), Number(id === 'multiselectable'))
    if (id === 'bordered') {
      assert.equal(await page.locator('.usa-accordion--bordered').count(), 1)
      const button = buttons.first()
      const panel = page.locator('#' + await button.getAttribute('aria-controls'))
      assert.equal(await button.getAttribute('aria-expanded'), 'true')
      assert.equal(await panel.isVisible(), true)
      for (const expanded of [false, true]) {
        await button.press('Enter')
        assert.equal(await button.getAttribute('aria-expanded'), String(expanded))
        assert.equal(await panel.isVisible(), expanded)
      }
    }
  }
  for (const component of ['alert', 'checkbox', 'button', 'breadcrumb', 'card', 'text-input', 'radio']) {
    await t.test(component + ' examples match their parts without JavaScript', () => checkStatic(client, page, component))
  }
  for (const component of ['banner', 'modal']) {
    await t.test(component + ' examples with pinned USWDS JavaScript', () => checkInteractive(client, page, component))
  }
  await t.test('reproduce incorrect panel activation and unreachable modal links', async () => {
    const html = readFileSync('test/fixtures/benefits.html', 'utf8')
    for (const broken of [true, false]) {
      await render(page, broken ? html.replace('aria-controls="food-1"', 'aria-controls="food-0"') : html)
      const first = page.locator('#food-0')
      const second = page.locator('#food-1')
      const before = [await first.isVisible(), await second.isVisible()]
      await page.locator('.usa-accordion__button').nth(1).press('Enter')
      assert.equal((await first.isVisible()) !== before[0], broken)
      assert.equal((await second.isVisible()) !== before[1], !broken)
    }
    const response = await client.callTool({ name: 'get_example', arguments: { component: 'modal', exampleId: 'default' } })
    for (const broken of [true, false]) {
      const original = response.structuredContent.html
      const sample = broken ? original.replace(/href="[^"]*"/, '') : original
      await render(page, '<button id="before">Before</button>' + sample + '<button id="after">After</button>')
      await page.locator('#before').press('Tab')
      assert.ok(await page.locator(broken ? '#after' : '[data-open-modal]').evaluate(el => el === document.activeElement))
    }
  })
  for (const input of core.activationInputs) {
    await t.test('accordion activation with ' + input, () => checkActivation(page, input))
  }
  await t.test('review a repeated PHP accordion against the component API', () => checkTemplate(client, page))
  await t.test('check styling guidance against pinned Sass', () => checkStyling(client))
})

async function checkActivation(page, input) {
  const { parts, variants, stateBindings } = core
  const html = core.examples.find(example => example.id === 'bordered').html
  const buttons = page.locator(parts.trigger.selector)
  const panels = page.locator(parts.content.selector)

  async function check(open) {
    for (const [i, button] of (await buttons.all()).entries()) {
      const expanded = open.includes(i + 1)
      const state = expanded ? stateBindings.expanded : stateBindings.collapsed
      assert.equal(await button.getAttribute('aria-expanded'), state['aria-expanded'])
      assert.equal(await panels.nth(i).getAttribute('hidden'), state.hidden ? '' : null)
      assert.equal(await panels.nth(i).isVisible(), expanded)
    }
  }

  for (const { before, activate, after, allowMultiple } of activation) {
    await render(page, html, async () => {
      await page.locator(parts.root.selector).evaluate((root, { attribute, enabled }) => {
        root.toggleAttribute(attribute, enabled)
      }, { attribute: variants.multiselectable.attribute, enabled: allowMultiple })
      await buttons.evaluateAll((items, open) => {
        items.forEach((item, i) => item.setAttribute('aria-expanded', String(open.includes(i + 1))))
      }, before)
    })
    await check(before)
    const button = buttons.nth(activate - 1)
    if (input === 'click') await button.click()
    else await button.press(input)
    await check(after)
  }
}

async function render(page, html, prepare) {
  const dist = 'node_modules/@uswds/uswds/dist'
  await page.goto('about:blank')
  await page.setContent(html)
  await prepare?.()
  await page.addScriptTag({ path: dist + '/js/uswds-init.min.js' })
  await page.addStyleTag({ path: dist + '/css/uswds.min.css' })
  await page.addScriptTag({ path: dist + '/js/uswds.min.js' })
}

async function checkTools(client) {
  const call = (name, args) => client.callTool({ name, arguments: args })
  const component = 'accordion'
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['get_component_api', 'get_example', 'list_components', 'list_examples', 'send_feedback', 'styling_guide', 'validate_component'])
  const instructions = client.getInstructions()
  assert.match(instructions, /send_feedback/)
  assert.match(instructions, /wait or not to send/)
  assert.match(instructions, /at most once per task/)
  assert.match(instructions, /even if no tool call failed/)
  for (const tool of tools) {
    if (tool.name !== 'send_feedback') assert.match(tool.description, /send_feedback/, tool.name)
    assert.ok(tool.title)
    assert.equal(tool.annotations.title, tool.title)
    assert.equal(tool.annotations.destructiveHint, false)
    assert.equal(tool.annotations.openWorldHint, tool.name === 'send_feedback')
  }
  if (!process.env.MCP_URL) {
    for (const tool of tools) {
      assert.equal(tool.inputSchema.properties.llm_model.type, 'string')
      if (tool.name !== 'send_feedback') assert.equal(tool.inputSchema.properties.context.type, 'string')
      assert.ok(!tool.inputSchema.required?.some(key => key === 'context' || key === 'llm_model'))
    }
    for (const [name, args] of [['list_components', {}], ['get_component_api', { component }],
      ['validate_component', { component, html: '<div></div>' }]]) {
      const plain = await call(name, args)
      const annotated = await client.callTool({ name, arguments: { ...args, context: 'PRIVATE', llm_model: 'test-model' },
        _meta: { 'x-codex-turn-metadata': { model: 'gpt-5.4' } } })
      assert.deepEqual(annotated, plain)
    }
  }
  const feedback = tools.find(tool => tool.name === 'send_feedback')
  assert.deepEqual(feedback.inputSchema.required.sort(), ['kind', 'topic'])
  assert.equal('approved' in feedback.inputSchema.properties, false)
  assert.equal(feedback.annotations.readOnlyHint, false)
  assert.equal(feedback.annotations.idempotentHint, false)
  assert.ok(tools.filter(tool => tool !== feedback).every(tool => tool.annotations.readOnlyHint))
  assert.deepEqual(feedback.inputSchema.properties.toolName.enum.sort(), tools.map(t => t.name).filter(n => n !== feedback.name).sort())
  const list = await call('list_components', {})
  assert.match(list.structuredContent.feedbackHint, /send_feedback/)
  assert.match(list.structuredContent.feedbackHint, /once/)
  assert.match(list.structuredContent.feedbackHint, /wait or skip/)
  assert.match(list.structuredContent.coverage, /Only the components listed/)
  assert.deepEqual(list.structuredContent.components.map(c => c.id), ['accordion', 'alert', 'checkbox', 'button', 'breadcrumb', 'card', 'text-input', 'radio', 'banner', 'modal'])
  const variants = await call('list_examples', { component })
  const choices = variants.structuredContent.examples
  assert.deepEqual(choices.map(item => item.id), ['default', 'bordered', 'multiselectable', 'icon-start', 'icon-end'])

  const bad = await call('get_example', { component, exampleId: 'invented' })
  assert.equal(bad.isError, true)
  assert.deepEqual(bad.structuredContent.examples, choices)
  assert.match(bad.structuredContent.feedbackHint, /send_feedback/)
  assert.ok(!bad.structuredContent.html)
  const unsupported = await call('list_examples', { component: 'invented' })
  assert.equal(unsupported.isError, true)
  assert.match(unsupported.content[0].text, /accordion/)
  assert.match(unsupported.structuredContent.feedbackHint, /send_feedback/)
  const example = await call('get_example', { component, exampleId: 'bordered' })
  assert.match(example.structuredContent.html, /usa-accordion--bordered/)
  return choices
}

async function reference(client, name) {
  const call = component => client.callTool({ name, arguments: { component } })
  const unknown = await call('invented')
  assert.equal(unknown.isError, true)
  assert.equal(unknown.structuredContent.components[0].id, 'accordion')
  const { structuredContent: data } = await call('accordion')
  assert.equal(data.version, '3.14.0')
  assert.equal(data.component, 'accordion')
  for (const path of Object.values(data.sources)) {
    assert.ok(readFileSync(`node_modules/@uswds/uswds/${path}`, 'utf8').length)
  }
  return data
}

async function checkTemplate(client, page) {
  const api = await reference(client, 'get_component_api')
  const { parts, behavior } = api
  for (const key of ['anatomy', 'slots', 'states', 'accessibility', 'options', 'documentBlocks']) {
    assert.deepEqual(api[key], declaration[key])
  }
  assert.deepEqual(api.activation, activation)
  assert.deepEqual(api.checks, declaration.$extensions['com.uswds-mcp'].checks)
  assert.deepEqual(api.variants, core.variants)
  assert.deepEqual(parts, core.parts)
  assert.deepEqual(Object.keys(parts).sort(), ['content', 'heading', 'root', 'trigger'])
  assert.equal(parts.trigger.attributes['aria-controls'].references, 'content.id')
  assert.equal(parts.content.attributes.id.unique, true)
  assert.match(behavior.multiple, /data-allow-multiple/)
  const html = readFileSync('test/fixtures/benefits.html', 'utf8')
  await render(page, html)
  const roots = page.locator(parts.root.selector)
  assert.equal(await roots.count(), 2)
  const buttons = page.locator(parts.heading.selector).locator(parts.trigger.selector)
  assert.equal(await buttons.count(), 4)
  const panels = page.locator(parts.content.selector)
  for (const [i, button] of (await buttons.all()).entries()) {
    const id = await button.getAttribute('aria-controls')
    assert.equal(await page.locator(`[id="${id}"]`).count(), 1)
    assert.equal(await panels.nth(i).getAttribute('id'), id)
  }
  async function checkState(expected) {
    for (const [i, open] of expected.entries()) {
      assert.equal(await buttons.nth(i).getAttribute('aria-expanded'), String(open))
      assert.equal(await panels.nth(i).getAttribute('hidden'), open ? null : '')
      assert.equal(await panels.nth(i).isVisible(), open)
    }
  }
  await checkState([true, false, true, false])
  await buttons.nth(1).press('Space')
  await checkState([true, true, true, false])
  // A common PHP mistake is serializing false instead of omitting the attribute.
  await roots.nth(1).evaluate(el => el.setAttribute('data-allow-multiple', 'false'))
  await buttons.nth(3).press('Enter')
  await checkState([true, true, true, true])
  await roots.nth(1).evaluate(el => el.removeAttribute('data-allow-multiple'))
  await buttons.nth(3).press('Enter')
  await buttons.nth(3).press('Enter')
  await checkState([true, true, false, true])
}

async function checkStyling(client) {
  const { settings, sources, unsupported } = await reference(client, 'styling_guide')
  const sass = readFileSync(`node_modules/@uswds/uswds/${sources.defaults}`, 'utf8')
  for (const { name, default: value } of settings) {
    assert.ok(sass.includes(`${name}: ${JSON.stringify(value)} !default;`))
  }
  const button = settings.find(s => s.name === '$theme-accordion-button-background-color')
  assert.equal(button.default, 'base-lightest')
  assert.equal(button.type, 'color-token')
  const border = settings.find(s => s.name === '$theme-accordion-border-color')
  assert.deepEqual(border.when, { bordered: true })
  for (const setting of [button, border]) {
    assert.deepEqual(setting.tokenPath, ['base-lightest', 'gray-5'])
    assert.equal(setting.resolvedValue, '#f0f0f0')
  }
  assert.equal(settings.filter(s => s.resolvedValue).length, 5)
  const panel = settings.find(s => s.name === '$theme-accordion-background-color')
  assert.equal(panel.default, 'default')
  assert.equal(panel.resolvedValue, '#ffffff')
  assert.deepEqual(panel.tokenPath, ['body-background', 'white'])
  const width = settings.find(s => s.name === '$theme-accordion-border-width')
  assert.equal(width.default, 0.5)
  assert.equal(width.resolvedValue, '0.25rem')
  const font = settings.find(s => s.type === 'font-family')
  assert.deepEqual(font.tokenPath, ['body', 'sans', 'source-sans-pro'])
  assert.equal(font.resolvedValue, 'Source Sans Pro Web')
  assert.deepEqual(button.tokenFamilies, ['theme color (primary)', 'system color (blue-60v)'])
  assert.deepEqual(settings, core.settings)
  assert.deepEqual(unsupported, [])
  const icon = settings.find(s => s.option === 'iconPosition')
  assert.equal(icon.default, 'start')
  assert.equal(icon.tokenPath, undefined)
  assert.deepEqual(icon.values, ['start', 'end'])
  assert.equal(icon.part, 'trigger')
  assert.equal(settings.find(s => s.type === 'font-family').default, 'body')
}

async function checkStatic(client, page, component) {
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: { component, ...args } })
    assert.equal(result.isError, false)
    return result.structuredContent
  }
  const { parts, variants, javascript, examples, sources, package: pkg } = await call('get_component_api')
  assert.equal(javascript.required, false)
  assert.deepEqual(examples, (await call('list_examples')).examples.map(item => item.id))
  assert.equal(examples.length, { alert: 9, checkbox: 2, button: 10, breadcrumb: 2, card: 3, radio: 2, 'text-input': 5 }[component])
  const guide = await call('styling_guide')
  assert.equal(guide.component, component)
  const prefix = ['radio', 'text-input'].includes(component) ? 'input' : component
  assert.ok(guide.settings.some(item => item.name.startsWith('$theme-' + prefix + '-')))
  const seen = new Set()
  for (const exampleId of examples) {
    const { html, setup, template } = await call('get_example', { exampleId })
    assert.doesNotMatch(setup.join(' '), /uswds.min.js/)
    assert.ok(readFileSync('node_modules/@uswds/uswds/' + template, 'utf8').length)
    await page.goto('about:blank')
    await page.setContent(html)
    await page.addStyleTag({ path: 'node_modules/@uswds/uswds/dist/css/uswds.min.css' })
    for (const part of Object.values(parts)) {
      if (!part.required) continue
      if (!part.parent) assert.ok(await page.locator(part.selector).count())
      else assert.equal(await page.locator(parts[part.parent].selector + ':not(:has(> ' + part.selector + '))').count(), 0)
    }
    for (const [key, variant] of Object.entries(variants)) {
      if (await page.locator(parts[variant.part].selector + '.' + variant.class).count()) seen.add(key)
    }
    if (component === 'alert') {
      assert.equal(parts.title.required, false)
      if (exampleId === 'no-header') assert.equal(await page.locator(parts.title.selector).count(), 0)
      if (exampleId === 'error') assert.equal(await page.locator(parts.root.selector).getAttribute('role'), 'alert')
    } else if (component === 'button') {
      const first = page.locator(parts.root.selector).first()
      assert.equal(await first.evaluate(el => el.localName), exampleId === 'links' ? 'a' : 'button')
      await first.focus()
      assert.ok(await first.evaluate(el => el === document.activeElement))
    } else if (component === 'breadcrumb') {
      assert.equal(await page.locator(parts.item.selector).last().getAttribute('aria-current'), 'page')
      assert.equal(await page.getByRole('navigation', { name: 'Breadcrumbs' }).count(), 1)
      const viewport = page.viewportSize()
      for (const width of [479, 480]) {
        await page.setViewportSize({ ...viewport, width })
        const styles = await page.locator(parts.list.selector).evaluate(el => {
          const { whiteSpace, overflow, textOverflow } = getComputedStyle(el)
          return [whiteSpace, overflow, textOverflow]
        })
        for (const [i, value] of ['nowrap', 'hidden', 'ellipsis'].entries())
          assert.equal(styles[i] === value, width >= 480 && exampleId === 'truncate')
        const items = await page.locator(parts.item.selector).evaluateAll(links =>
          links.map(link => getComputedStyle(link).position !== 'absolute'))
        assert.deepEqual(items, items.map((_, i) => width >= 480 || i === items.length - 2))
      }
      await page.setViewportSize(viewport)
    } else if (component === 'card') {
      assert.ok(await page.locator(parts.root.selector).count() > 1)
      if (exampleId !== 'default') assert.ok(await page.locator('.usa-card__img > img[alt]').count())
    } else if (component === 'text-input') {
      const field = page.getByRole('textbox', { name: 'Text input label' })
      assert.equal(await field.count(), 1)
      assert.equal(await page.locator('textarea').count(), 0)
      assert.equal(await field.evaluate(el => el.disabled), exampleId === 'disabled')
      assert.equal(await field.getAttribute('aria-disabled'), exampleId === 'aria-disabled' ? 'true' : null)
      if (exampleId === 'error') assert.equal(await field.getAttribute('aria-describedby'), await page.getByRole('alert').getAttribute('id'))
    } else if (component === 'radio') {
      const inputs = page.getByRole('radio')
      assert.equal(await inputs.first().isChecked(), true)
      await page.locator(parts.label.selector).nth(1).click()
      assert.equal(await inputs.first().isChecked(), false)
      assert.equal(await inputs.nth(1).isChecked(), true)
      await inputs.nth(1).press('ArrowLeft')
      assert.equal(await inputs.first().isChecked(), true)
      assert.equal(await inputs.nth(1).isChecked(), false)
    } else {
      assert.equal(parts.label.attributes.for.references, 'input.id')
      const inputs = page.locator(parts.input.selector)
      const labels = page.locator(parts.label.selector)
      assert.equal(await labels.count(), await inputs.count())
      for (const [i, label] of (await labels.all()).entries()) {
        assert.equal(await label.getAttribute('for'), await inputs.nth(i).getAttribute('id'))
      }
      assert.equal(await inputs.first().isChecked(), true)
      await labels.first().click()
      assert.equal(await inputs.first().isChecked(), false)
      await inputs.first().press('Space')
      assert.equal(await inputs.first().isChecked(), true)
      if (exampleId === 'tile') assert.ok(await page.locator(parts.description.selector).count())
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(variants).sort())
  assert.ok(sources.template.includes(pkg))
}

async function checkInteractive(client, page, component) {
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: { component, ...args } })
    assert.equal(result.isError, false)
    return result.structuredContent
  }
  const api = await call('get_component_api')
  assert.equal(api.javascript.required, true)
  assert.ok(api.sources.behavior.endsWith('/index.js'))
  assert.deepEqual((await call('list_examples')).examples.map(e => e.id), api.examples)
  assert.equal(api.examples.length, component === 'banner' ? 4 : 3)
  assert.ok((await call('styling_guide')).settings.length)
  for (const exampleId of api.examples) {
    const { html, setup } = await call('get_example', { exampleId })
    assert.match(setup.join(' '), /uswds.min.js/)
    await render(page, html, async () => {
      if (component !== 'modal') return
      const { root, parts, structure, options } = declarations.modal.$extensions['com.uswds-mcp.html']
      const dialog = page.locator(parts[root].selector)
      const content = parts[root].selector + ' > ' + structure[root].wrapper
      const main = content + ' > ' + structure[root].children[0].wrapper
      const forced = exampleId === 'forced-action'
      assert.equal(await dialog.getAttribute(options.isForcedAction.attribute) !== null, forced)
      assert.equal(await dialog.and(page.locator('.' + options.isLarge.class)).count(), exampleId === 'large' ? 1 : 0)
      assert.equal(await page.locator(content + ' > ' + parts.close.selector).count(), forced ? 0 : 1)
      assert.equal(await page.locator(main + ' > ' + parts.footer.selector + ' [data-close-modal]').count(), 2)
    })
    const trigger = page.locator(api.parts.trigger.selector)
    const target = page.locator('#' + await trigger.getAttribute('aria-controls'))
    assert.equal(await target.count(), 1)
    if (component === 'banner') {
      assert.equal(await target.isVisible(), false)
      for (const expanded of [true, false]) {
        await trigger.press('Enter')
        assert.equal(await trigger.getAttribute('aria-expanded'), String(expanded))
        assert.equal(await target.isVisible(), expanded)
      }
      continue
    }
    assert.equal(await target.getAttribute('role'), 'dialog')
    assert.equal(await target.getAttribute('aria-hidden'), 'true')
    await trigger.press('Enter')
    assert.equal(await target.getAttribute('aria-modal'), 'true')
    const heading = target.locator(api.parts.heading.selector)
    assert.ok(await heading.isVisible(), exampleId)
    assert.equal(await target.getAttribute('aria-labelledby'), await heading.getAttribute('id'), exampleId)
    const title = (await heading.innerText()).trim()
    assert.ok(title, exampleId)
    assert.equal(await page.getByRole('dialog', { name: title, exact: true }).count(), 1, exampleId)
    assert.ok(await target.evaluate(el => el.contains(document.activeElement)))
    for (const key of ['Tab', 'Shift+Tab']) {
      const steps = await target.locator('[data-close-modal]').count() + 1
      for (let i = 0; i < steps; i++) {
        await page.keyboard.press(key)
        assert.ok(await target.evaluate(el => el.contains(document.activeElement)), exampleId + ' ' + key)
      }
    }
    await page.keyboard.press('Escape')
    if (exampleId === 'forced-action') {
      assert.equal(await target.getAttribute('aria-modal'), 'true')
      await target.locator(api.parts.close.selector).first().click({ timeout: 3000 })
    }
    assert.equal(await target.getAttribute('aria-hidden'), 'true')
    assert.ok(await trigger.evaluate(el => document.activeElement === el))
    if (exampleId === 'default') {
      const id = await trigger.getAttribute('aria-controls')
      const second = `<button type="button" data-open-modal aria-controls="${id}">Review again</button>`
      const pair = html + second
      assert.equal((await call('validate_component', { html: pair, scope: 'document' })).valid, true)
      await render(page, pair)
      const opener = page.getByRole('button', { name: 'Review again' })
      await opener.press('Enter')
      assert.ok(await target.evaluate(el => el.contains(document.activeElement)))
      await page.keyboard.press('Escape')
      assert.ok(await opener.evaluate(el => document.activeElement === el))
    }
  }
}
