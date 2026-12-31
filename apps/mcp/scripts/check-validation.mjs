import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const accordion = readFileSync('test/fixtures/benefits.html', 'utf8')
const checkbox = `<div class="usa-checkbox">
  <input class="usa-checkbox__input usa-checkbox__input--tile" type="checkbox" id="a">
  <label class="usa-checkbox__label" for="a">First</label>
</div>`
const alert = `<div class="usa-alert">
  <div class="usa-alert__body"><p class="usa-alert__text">Notice</p></div>
</div>`

const button = '<button class="usa-button" type="submit">Apply</button><a class="usa-button" href="/help">Help</a>'
const breadcrumb = `<nav class="usa-breadcrumb" aria-label="Location">
  <ol class="usa-breadcrumb__list">
    <li class="usa-breadcrumb__list-item"><a class="usa-breadcrumb__link" href="/">Home</a></li>
    <li class="usa-breadcrumb__list-item usa-current" aria-current="page">Apply</li>
  </ol>
</nav>`
const card = `<article class="usa-card"><div class="usa-card__container">
  <header class="usa-card__header"><h3 class="usa-card__heading">Benefits</h3></header>
  <div class="usa-card__media usa-card__media--inset"><div class="usa-card__img"><img src="/demo.jpg" alt=""></div></div>
  <footer class="usa-card__footer">${button}</footer>
</div></article>`

const textInput = `<label class="usa-label" for="zip">ZIP code</label>
  <span class="usa-hint" id="format">Five digits</span>
  <span class="usa-error-message" id="issue">Enter your ZIP code</span>
  <input class="usa-input usa-input--error" id="zip" aria-describedby="format issue">`
const radio = `<fieldset><legend>Delivery</legend>
  <div class="usa-radio"><input class="usa-radio__input" type="radio" id="post" name="delivery" value="post" checked>
    <label class="usa-radio__label" for="post">Post</label></div>
  <div class="usa-radio"><input class="usa-radio__input" type="radio" id="email" name="delivery" value="email">
    <label class="usa-radio__label" for="email">Email</label></div>
</fieldset>`

const banner = `<section class="usa-banner" aria-label="Official site"><div class="usa-accordion">
  <header class="usa-banner__header"><div class="usa-banner__inner">
    <button type="button" class="usa-banner__button usa-accordion__button" aria-controls="guidance" aria-expanded="false">Details</button>
  </div></header>
  <div class="usa-banner__content usa-accordion__content" id="guidance">Official site</div>
</div></section>`
const modal = `<button type="button" data-open-modal aria-controls="confirm">Review</button>
<div class="usa-modal" id="confirm" aria-labelledby="title" aria-describedby="summary">
  <div class="usa-modal__content"><div class="usa-modal__main">
    <h3 class="usa-modal__heading" id="title">Continue?</h3>
    <p id="summary">Check your answers.</p>
    <button type="button" data-close-modal>Return</button>
  </div></div>
</div>`

export async function checkValidation(t, client) {
  const call = args => client.callTool({ name: 'validate_component', arguments: args })
  async function validate(component, html, scope) {
    const result = await call({ component, html, scope })
    assert.equal(result.isError, false)
    assert.equal(result.structuredContent.version, '3.14.0')
    return result.structuredContent
  }

  await t.test('all pinned examples pass static validation', async () => {
    const catalog = JSON.parse(readFileSync('src/catalog.json', 'utf8'))
    for (const [component, record] of Object.entries(catalog.components)) {
      const { structuredContent: { requirements: api, version } } = await client.callTool({
        name: 'get_component', arguments: { component, view: 'requirements' },
      })
      const slug = component === 'radio' ? 'radio-buttons' : component
      const section = component === 'banner' ? 'default-banner' : slug
      const base = 'https://designsystem.digital.gov/components/' + slug + '/'
      assert.equal(api.guidance.usage, base + '#' + section + '-guidance')
      assert.equal(api.guidance.accessibility, base + '#accessibility-' + section)
      assert.equal(api.guidance.tests, base + 'accessibility-tests/')
      assert.match(api.guidance.scope, /cannot certify accessibility/)
      assert.ok(api.source.endsWith('/v' + version + '/'))
      assert.match(api.review.join(' '), /screen reader/i)
      for (const { html, id } of record.examples) {
        const result = await validate(component, html, 'document')
        assert.deepEqual(result.findings, [], component + '/' + id)
        assert.equal(result.valid, true)
        assert.deepEqual(result.guidance, api.guidance)
        assert.deepEqual(result.manualChecks, api.review)
      }
    }
  })

  await t.test('find defects by specification path and verify the corrections', async () => {
    for (const [component, fixed, from, to, path] of [
      ['banner', banner, 'aria-controls="guidance"', 'aria-controls="missing"', 'trigger.attributes.aria-controls.references'],
      ['banner', banner, 'usa-accordion__button', '', 'trigger.classes'],
      ['banner', banner, 'aria-expanded="false"', '', 'trigger.attributes.aria-expanded.required'],
      ['modal', modal, 'aria-controls="confirm"', 'aria-controls="summary"', 'trigger.attributes.aria-controls.references'],
      ['modal', modal, 'aria-controls="confirm"', '', 'trigger.attributes.aria-controls.required'],
      ['modal', modal, 'data-open-modal', '', 'trigger.required'],
      ['modal', modal, 'data-close-modal', '', 'close.required'],
      ['modal', modal, 'aria-labelledby="title"', 'aria-labelledby="summary"', 'root.attributes.aria-labelledby.references'],
      ['modal', modal, 'aria-describedby="summary"', '', 'root.attributes.aria-describedby.required'],
      ['modal', modal, 'aria-describedby="summary"', 'aria-describedby="absent"', 'root.attributes.aria-describedby.references'],
      ['text-input', textInput, 'for="zip"', 'for="other"', 'root.attributes.id.labelledBy'],
      ['text-input', textInput, 'aria-describedby="format issue"', '', 'root.attributes.aria-describedby.requiredTarget'],
      ['text-input', textInput, 'format issue', 'format', 'root.attributes.aria-describedby.requiredTarget'],
      ['text-input', textInput, 'format issue', 'missing issue', 'root.attributes.aria-describedby.references'],
      ['text-input', textInput, 'id="format"', 'id="issue"', 'root.attributes.aria-describedby.references'],
      ['radio', radio, 'for="post"', 'for="email"', 'label.attributes.for.references'],
      ['radio', radio, 'type="radio"', 'type="checkbox"', 'input.attributes.type.value'],
      ['radio', radio, 'name="delivery"', '', 'input.attributes.name.required'],
      ['radio', radio, 'name="delivery"', 'name="method"', 'input.group.shared'],
      ['radio', radio, 'value="email"', 'value="email" checked', 'input.group.exclusive'],
      ['radio', radio, '<legend>Delivery</legend>', '', 'input.group.caption'],
      ['button', button, 'type="submit"', '', 'root.attributes.type.required'],
      ['button', button, 'type="submit"', 'type="link"', 'root.attributes.type.values'],
      ['button', button, 'href="/help"', '', 'root.attributes.href.required'],
      ['button', button, '<button', '<span', 'root.elements'],
      ['breadcrumb', breadcrumb, 'aria-label="Location"', '', 'root.attributes.aria-label.required'],
      ['breadcrumb', breadcrumb, 'aria-current="page"', '', 'item.attributes.aria-current.required'],
      ['breadcrumb', breadcrumb, 'aria-current="page"', 'aria-current="step"', 'item.attributes.aria-current.value'],
      ['breadcrumb', breadcrumb, '<li ', '<li aria-current="page" ', 'item.attributes.aria-current.position'],
      ['breadcrumb', breadcrumb, 'usa-breadcrumb__link', 'other', 'link.required'],
      ['card', card, 'usa-card__container', 'other', 'container.required'],
      ['card', card, '<h3', '<div', 'heading.elements'],
      ['card', card, 'usa-card__img', 'other', 'image.required'],
      ['card', card, '<article class="usa-card"', '<article class="usa-card usa-card__media--inset"', 'variants.inset.part'],
      ['accordion', accordion, 'aria-expanded="true"', 'aria-expanded="1"', 'trigger.attributes.aria-expanded.values'],
      ['accordion', accordion, 'aria-controls="food-0"', '', 'trigger.attributes.aria-controls.required'],
      ['accordion', accordion, 'type="button"', '', 'trigger.attributes.type.required'],
      ['accordion', accordion, '<button ', '<a ', 'trigger.elements'],
      ['accordion', accordion, 'aria-controls="food-0"', 'aria-controls="housing-0"', 'trigger.attributes.aria-controls.references'],
      ['checkbox', checkbox, 'type="checkbox"', 'type="radio"', 'input.attributes.type.value'],
      ['checkbox', checkbox, 'for="a"', 'for="missing"', 'label.attributes.for.references'],
      ['checkbox', checkbox, 'class="usa-checkbox__label"', 'class="usa-checkbox__label usa-checkbox__input--tile"', 'variants.tile.part'],
      ['alert', alert, 'usa-alert__text', 'other', 'description.required'],
      ['alert', alert, '<p', '<div><p', 'description.parent'],
    ]) {
      const bad = await validate(component, fixed.replace(from, to), 'document')
      assert.equal(bad.valid, false)
      const rule = component + '.' + (path.startsWith('variants.') ? path : 'parts.' + path)
      const finding = bad.findings.find(f => f.rule === rule)
      assert.ok(finding?.fix && finding.message && finding.impact && finding.location.line > 0 && finding.location.column > 0, rule)
      assert.equal(finding.severity, 'error')
      assert.ok(['usage', 'accessibility'].includes(finding.relatedGuidance))
      assert.ok(bad.guidance[finding.relatedGuidance])
      assert.ok(finding.source)
      assert.equal(bad.sources[finding.evidence], finding.source)
      assert.ok(readFileSync('node_modules/@uswds/uswds/' + finding.source, 'utf8').length)
    }
    for (const [component, html] of Object.entries({ accordion, alert, checkbox, button, breadcrumb, card, radio, 'text-input': textInput, banner, modal })) {
      assert.equal((await validate(component, html)).valid, true)
    }
  })

  await t.test('pair each accordion trigger with its own panel without echoing IDs', async () => {
    const reused = accordion.replace('aria-controls="food-1"', 'aria-controls="food-0"')
    const swapped = reused.replace('aria-controls="food-0"', 'aria-controls="food-1"')
    for (const [html, expected] of [[reused, 1], [swapped, 2]]) {
      const result = await validate('accordion', html, 'document')
      assert.equal(result.valid, false)
      const pairs = result.findings.filter(f => f.rule.endsWith('aria-controls.pairing'))
      assert.equal(pairs.length, expected)
      assert.equal(pairs.at(-1).location.line, 7)
      assert.equal(pairs.at(-1).related.line, 9)
      assert.match(pairs[0].fix, /line/)
      assert.match(pairs[0].impact, /panel/)
      assert.doesNotMatch(JSON.stringify(result), /food-[01]/)
    }
    const adjacent = accordion.replace(/<div id="food-0".*?<\/div>/, '').replace('aria-controls="food-0"', 'aria-controls="food-1"')
    const inner = adjacent.replaceAll('food-', 'inside-').replaceAll('housing-', 'other-')
    for (const html of [adjacent, accordion.replace('Check eligibility.', inner)]) {
      for (const scope of ['fragment', 'document']) {
        const result = await validate('accordion', html, scope)
        assert.equal(result.valid, false)
        assert.ok(result.findings.some(f => f.rule.endsWith('.pairing') && f.severity === 'error'))
      }
    }
    const reversed = await validate('accordion', accordion.replace('aria-controls="food-0"', 'aria-controls="food-1"'))
    assert.deepEqual(reversed.findings.filter(f => f.rule.endsWith('.pairing')).map(f => f.location.line), [3])
    const bad = await validate('accordion', reused)
    assert.ok(bad.findings.some(f => f.rule.endsWith('content.orphan')))
    const nested = accordion.replace('Check eligibility.', reused.replaceAll('food-', 'nested-').replaceAll('housing-', 'inner-'))
    assert.equal((await validate('accordion', nested)).valid, false)
    assert.equal((await validate('accordion', accordion, 'document')).valid, true)
    const partial = accordion.slice(0, accordion.indexOf('<div id="food-0"')) + '</div>'
    assert.equal((await validate('accordion', partial)).valid, null)
    assert.equal((await validate('accordion', partial, 'document')).valid, false)
    const panelOnly = '<div class="usa-accordion"><div class="usa-accordion__content" id="p"></div></div>'
    assert.equal((await validate('accordion', panelOnly)).valid, null)
    assert.equal((await validate('accordion', panelOnly, 'document')).valid, false)
    const crossed = await validate('accordion', accordion.replace('aria-controls="food-0"', 'aria-controls="housing-0"'))
    const ref = crossed.findings.find(f => f.rule.endsWith('aria-controls.references'))
    assert.match(ref.impact, /another accordion/)
    assert.match(ref.source, /toggle\.js$/)
    assert.match(ref.fix, /line 5/)
  })

  await t.test('cite the relevant pinned templates and check modal anchor access', async () => {
    const link = await validate('button', '<a class="usa-button">Read</a>')
    assert.match(link.findings[0].source, /usa-button--links\.twig$/)
    const tile = await validate('checkbox', checkbox.replace('class="usa-checkbox"', 'class="usa-checkbox usa-checkbox__input--tile"'))
    assert.match(tile.findings[0].source, /usa-checkbox--tile\.twig$/)
    for (const [name, html] of [['checkbox', checkbox], ['radio', radio]]) {
      const misplaced = html.replace('<label ', `<span class="usa-${name}__label-description">Hint</span><label `)
      const result = await validate(name, misplaced)
      const finding = result.findings.find(f => f.rule.endsWith('description.parent'))
      assert.equal(finding.source, `packages/usa-${name}/src/usa-${name}--tile.twig`)
    }
    const anchor = modal.replace(/<button.*?Review<\/button>/, '<a data-open-modal aria-controls="confirm">Review</a>')
    const broken = await validate('modal', anchor)
    assert.equal(broken.valid, false)
    assert.match(broken.findings[0].impact, /keyboard/i)
    assert.equal((await validate('modal', anchor.replace('<a ', '<a href="#confirm" '))).valid, true)
    assert.equal((await validate('modal', modal)).valid, true)
  })

  await t.test('scope rules to each component and each list on a mixed page', async () => {
    const second = breadcrumb.replace('aria-label="Location"', 'aria-labelledby="trail"')
    const tile = JSON.parse(readFileSync('src/catalog.json', 'utf8')).components.radio.examples.find(e => e.id === 'tile')
    const textarea = '<label class="usa-label" for="details">Details</label><textarea id="details" class="usa-textarea usa-input--error"></textarea>'
    const html = banner + modal + textarea + textInput + radio + tile.html + breadcrumb + alert + accordion + checkbox + card + '<h2 id="trail">Location</h2>' + second
    for (const component of ['accordion', 'alert', 'checkbox', 'button', 'breadcrumb', 'card', 'text-input', 'radio', 'banner', 'modal']) {
      const result = await validate(component, html, 'document')
      assert.deepEqual(result.findings, [], component)
      if (component === 'accordion') assert.equal(result.instances, 2)
      if (component === 'text-input') assert.equal(result.instances, 1)
      if (component === 'radio') assert.equal(result.instances, 6)
      if (component === 'button' || component === 'breadcrumb') assert.equal(result.instances, 2)
    }
    const broken = html.replace('href="/help"', '')
    assert.equal((await validate('button', broken)).valid, false)
    assert.equal((await validate('card', broken)).valid, true)
  })

  await t.test('separate missing context from defects and untested behavior in two reviews', async () => {
    for (const [component, fixed, target, expected] of [
      ['accordion', accordion, 'food-0', /Space.*aria-expanded/],
      ['modal', modal, 'confirm', /Escape.*actual opener/],
    ]) {
      const broken = fixed.replace(`aria-controls="${target}"`, 'aria-controls="absent"')
      const partial = await validate(component, broken)
      assert.equal(partial.valid, null)
      const full = await validate(component, broken, 'document')
      assert.equal(full.valid, false)
      for (const result of [partial, full]) {
        const finding = result.findings.find(f => f.attribute === 'aria-controls')
        assert.equal(finding.severity, result === partial ? 'unknown' : 'error')
        assert.equal(finding.relatedGuidance, 'accessibility')
        assert.match(result.manualChecks.join(' '), expected)
      }
      const corrected = await validate(component, fixed, 'document')
      assert.equal(corrected.valid, true)
      assert.deepEqual(corrected.manualChecks, full.manualChecks)
      assert.deepEqual(corrected.guidance, full.guidance)
    }
  })

  await t.test('resolve openers independently for each dialog', async () => {
    const other = modal.replaceAll('confirm', 'other').replaceAll('title', 'heading').replaceAll('summary', 'message')
    assert.equal((await validate('modal', modal + other, 'document')).valid, true)
    const crossed = modal + other.replace('aria-controls="other"', 'aria-controls="confirm"')
    assert.ok((await validate('modal', crossed, 'document')).findings.some(f => f.rule === 'modal.parts.trigger.required'))
    assert.equal((await validate('modal', modal.slice(modal.indexOf('<div')))).valid, null)
    assert.equal((await validate('modal', modal.replace('aria-controls="confirm"', 'aria-controls="absent"'))).valid, null)
  })

  await t.test('recognize the USWDS Search label on the associated search field only', async () => {
    const search = '<label class="usa-sr-only" for="q">Search</label><input class="usa-input" type="search" id="q">'
    for (const scope of ['fragment', 'document']) {
      const result = await validate('text-input', search, scope)
      assert.equal(result.valid, true)
      assert.deepEqual(result.findings, [])
      const wrong = await validate('text-input', search.replace('for="q"', 'for="other"'), scope)
      assert.equal(wrong.valid, scope === 'document' ? false : null)
      assert.equal(wrong.findings[0].rule, 'text-input.parts.root.attributes.id.labelledBy')
    }
    assert.equal((await validate('text-input', search.replace('usa-sr-only', 'usa-label'), 'document')).valid, true)
    assert.equal((await validate('text-input', search.replace('type="search"', 'type="text"'), 'document')).valid, false)
    assert.equal((await validate('text-input', search.replaceAll('label', 'span'), 'document')).valid, false)
    const duplicate = await validate('text-input', search + '<span id="q"></span>', 'document')
    assert.deepEqual(duplicate.findings.map(f => f.rule), ['text-input.parts.root.attributes.id.unique'])
  })

  await t.test('separate unknowns, warnings and errors', async () => {
    const partialGroup = radio.slice(radio.indexOf('<div'), radio.indexOf('</fieldset>'))
    assert.equal((await validate('radio', partialGroup)).valid, null)
    assert.equal((await validate('radio', partialGroup, 'document')).valid, false)
    assert.equal((await validate('text-input', textInput.replace('format issue', 'format outside'))).valid, null)
    assert.equal((await validate('text-input', '<input class="usa-input" id="local">')).valid, null)
    const missing = checkbox.replace('for="a"', 'for="missing"')
    const fragment = await validate('checkbox', missing)
    assert.equal(fragment.scope, 'fragment')
    assert.equal(fragment.valid, null)
    assert.equal(fragment.findings[0].severity, 'unknown')
    assert.deepEqual(fragment.findings[0].location, { line: 3, column: 38 })
    const partial = await validate('checkbox', '<label class="usa-checkbox__label" for="x">First</label>')
    assert.equal(partial.valid, null)
    assert.equal((await validate('checkbox', missing, 'document')).valid, false)
    const warning = await validate('accordion', accordion.replace('data-allow-multiple', 'data-allow-multiple="false"'))
    assert.equal(warning.valid, true)
    assert.equal(warning.findings[0].severity, 'warning')
    assert.equal((await validate('accordion', accordion.replaceAll('h3', 'h2'))).valid, true)
  })

  await t.test('check global ID uniqueness and nearest component ownership', async () => {
    const duplicate = await validate('accordion', accordion.replaceAll('housing-0', 'food-0'))
    assert.equal(duplicate.instances, 2)
    const firstDuplicate = duplicate.findings.find(f => f.rule.endsWith('id.unique'))
    assert.equal(firstDuplicate.location.line, 5)
    assert.equal(firstDuplicate.related.line, 15)
    assert.equal(duplicate.findings.filter(f => f.rule.endsWith('id.unique')).length, 2)
    assert.equal(duplicate.findings.filter(f => f.rule.endsWith('controls.references')).length, 2)
    const other = await validate('checkbox', '<span id="a"></span>' + checkbox)
    assert.equal(other.valid, false)
    const nested = accordion.replace('Check eligibility.', accordion.replaceAll('food-', 'f-').replaceAll('housing-', 'h-'))
    assert.equal((await validate('accordion', nested)).valid, true)
    const crossed = await validate('accordion', nested.replace('aria-controls="food-0"', 'aria-controls="f-0"'))
    assert.match(crossed.findings[0].message, /different component/)
  })

  await t.test('bound input and output and avoid echoing submitted content', async () => {
    for (const html of ['   ', 'é'.repeat(32769)]) {
      assert.equal((await call({ component: 'alert', html })).isError, true)
    }
    const result = await validate('alert', '<div class="usa-alert">Private fixture</div>'.repeat(60))
    assert.equal(result.truncated, true)
    assert.equal(result.findings.length, 50)
    assert.doesNotMatch(JSON.stringify(result), /Private fixture/)
    const inert = await validate('alert', alert + '<script>throw Error("ignore")</script><template><div class="usa-alert"></div></template>')
    assert.equal(inert.instances, 1)
  })
}
