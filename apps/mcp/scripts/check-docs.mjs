import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { parse } from 'parse5'
import { components as declarations } from 'uswds-design-data/components'
import { preview } from 'vite'
import { components, lookup, version } from '../src/components/index.ts'
import { feedbackSchema } from '../src/feedback.ts'
import { validateComponent } from '../src/validate.ts'

const read = name => readFileSync('docs/' + name + '.md', 'utf8')
const coverage = read('coverage')
assert.ok(coverage.includes('USWDS ' + version))
const rows = [...coverage.matchAll(/^\| `([\w-]+)` \| (\d+) \|/gm)]
assert.deepEqual(rows.map(row => row[1]).sort(), components.map(c => c.id).sort())
for (const [, id, count] of rows) assert.equal(lookup(id).choices.length, Number(count), id)

const tools = read('tools')
const examples = [...tools.matchAll(/^## (\w+)\n\n```json\n([\s\S]*?)\n```/gm)]
assert.equal(examples.length, 7)
const feedback = feedbackSchema(examples.map(([, name]) => name).filter(name => name !== 'send_feedback'))
for (const [, name, json] of examples) {
  const { component, exampleId, html, scope } = JSON.parse(json)
  if (name === 'list_components') continue
  if (name === 'send_feedback') {
    feedback.parse(JSON.parse(json))
    continue
  }
  const entry = lookup(component)
  assert.ok(entry, name)
  if (exampleId) assert.ok(entry.choices.some(e => e.id === exampleId))
  if (html) {
    const result = validateComponent(entry.spec, html, scope)
    assert.ok(tools.includes(result.findings[0].rule))
  }
}
console.log('Verified component coverage and tool examples.')

// Check what a crawler receives from the packaged Worker before JavaScript runs.
const origin = 'https://uswds-mcp.com'
const paths = readdirSync('docs').filter(file => file.endsWith('.md'))
  .map(file => file === 'index.md' ? '/' : '/' + file.slice(0, -3))
paths.push(...Object.keys(declarations).map(name => '/components/' + name))
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
async function get(path, status = 200) {
  const response = await fetch(new URL(path, base), { redirect: 'manual' })
  assert.equal(response.status, status, path)
  return response.text()
}

function elements(node) {
  return [node, ...(node.childNodes ?? []).flatMap(elements)]
}
const content = node => elements(node).map(n => n.value).join('')
const attr = (node, key) => node.attrs?.find(a => a.name === key)?.value

try {
  const declaration = JSON.parse(await get('/design-data/accordion.json'))
  assert.equal(declaration.$id, origin + '/design-data/accordion.json')
  assert.equal(declaration.$extensions['com.uswds-mcp'].version, version)
  const downloads = new Set([declaration.$id])
  for (const expected of Object.values(declarations)) {
    const v2 = await fetch(new URL('/mcp/v2', base), {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'tools/call',
        params: { name: 'get_component', arguments: { component: expected.name } },
      }),
    })
    assert.equal(v2.status, 200)
    const { result } = await v2.json()
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(JSON.parse(await get(new URL(expected.$id).pathname)), expected)
    downloads.add(expected.$id)
  }
  console.log(`Verified ${Object.keys(declarations).length} canonical downloads and MCP v2 responses.`)
  const accordion = await get('/accordion')
  assert.ok(accordion.includes('Markup for USWDS ' + version))
  assert.ok(accordion.includes('$theme-accordion-icon-position'))
  for (const value of ['base-lightest', 'gray-5', '#f0f0f0', '0.25rem', 'Source Sans Pro Web', '200% zoom', 'body-background']) assert.ok(accordion.includes(value))
  const sitemap = await get('/sitemap.xml')
  const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1])
  assert.deepEqual(urls.sort(), paths.map(path => origin + path).sort())
  assert.ok((await get('/robots.txt')).includes('Sitemap: ' + origin + '/sitemap.xml'))
  assert.match(await get('/not-a-doc', 404), /name="robots" content="noindex"/)

  const titles = new Set()
  const descriptions = new Set()
  const ids = new Map()
  const links = []
  for (const path of paths) {
    const nodes = elements(parse(await get(path)))
    const one = (tag, key, value) => {
      const matches = nodes.filter(n => n.tagName === tag && (!key || attr(n, key) === value))
      assert.equal(matches.length, 1, path + ' expected one ' + (value ?? tag))
      return matches[0]
    }
    one('h1')
    assert.ok(!nodes.some(n => attr(n, 'name') === 'robots' && /noindex/i.test(attr(n, 'content'))), path)
    const title = one('title').childNodes[0].value.trim()
    const description = attr(one('meta', 'name', 'description'), 'content').trim()
    assert.ok(title && description, path)
    titles.add(title)
    descriptions.add(description)
    assert.equal(attr(one('link', 'rel', 'canonical'), 'href'), origin + path)
    for (const [key, expected] of [['url', origin + path], ['title', title], ['description', description]]) {
      assert.equal(attr(one('meta', 'property', 'og:' + key), 'content'), expected)
    }
    ids.set(path, new Set(nodes.map(n => attr(n, 'id')).filter(Boolean)))
    if (path === '/components') {
      const anchors = nodes.filter(n => n.tagName === 'a')
      const files = anchors.filter(n => attr(n, 'download') != null).map(n => new URL(attr(n, 'href'), origin).href)
      assert.deepEqual(files.sort(), Object.values(declarations).map(c => c.$id).sort())
      for (const { name, meta } of Object.values(declarations)) {
        const heading = one('h3', 'id', name)
        assert.ok(elements(heading).some(n => attr(n, 'href') === '/components/' + name), name)
        assert.ok(anchors.some(n => attr(n, 'href') === meta.documentationUrl), name)
      }
    }
    if (path.startsWith('/components/')) {
      const entry = declarations[path.slice('/components/'.length)]
      const main = one('main')
      assert.ok(content(one('h1')).includes(entry.displayName), path)
      assert.equal(attr(one('a', 'download', ''), 'href'), new URL(entry.$id).pathname)
      assert.deepEqual(JSON.parse(content(one('pre'))), { component: entry.name })
      const text = content(main)
      for (const block of entry.documentBlocks) assert.ok(text.includes(block.content), path)
      const items = elements(main).filter(n => n.tagName === 'li')
      for (const part of entry.anatomy ?? []) {
        const item = items.find(n => content(n).trimStart().startsWith(part.name + ' '))
        assert.ok(item, path + ' ' + part.name)
        if (part.component)
          assert.ok(elements(item).some(n => attr(n, 'href') === '/components/' + part.component), path)
        if (part.presentWhen) {
          const line = content(item)
          assert.ok(line.includes('Conditional') && line.includes('Shown only when'), path)
          for (const state of part.presentWhen.states ?? []) assert.ok(line.includes(state), path)
          for (const [option, value] of Object.entries(part.presentWhen.options ?? {}))
            assert.ok(line.includes(option + ' is ' + [value].flat().join(' or ')), path)
        }
      }
      const rows = elements(main).filter(n => n.tagName === 'tr').map(content)
      for (const [name, option] of Object.entries(entry.options ?? {})) {
        const row = rows.find(r => r.startsWith(name + option.type))
        assert.ok(row?.includes(option.description), path + ' ' + name)
        if (option.default != null) assert.ok(row.includes('Default ' + option.default), path)
        if (option.minimum != null) assert.ok(row.includes('Minimum ' + option.minimum), path)
        for (const { value } of option.values ?? []) assert.ok(row.includes(value), path)
      }
      if (entry.name === 'button-group') {
        const slot = rows.find(row => row.startsWith('default'))
        assert.ok(slot?.includes('Appears in item.') && slot.includes('Preferred components button') && slot.includes('Minimum 1'))
      }
      for (const slot of entry.slots ?? []) {
        if (!slot.collection) continue
        const repetition = `Repeats ${slot.part} for each entry in ${slot.collection}.`
        const slotRow = rows.find(row => row.startsWith(slot.name) && row.includes(repetition))
        assert.ok(slotRow, path)
        if (slot.min != null) assert.ok(slotRow.includes('Minimum ' + slot.min), path)
        const itemsRow = rows.find(row => row.startsWith(slot.collection + 'array'))
        assert.ok(itemsRow, path)
        for (const [key, field] of Object.entries(entry.options[slot.collection].items.properties ?? {}))
          assert.ok(itemsRow.includes(key) && itemsRow.includes(field.description), path + ' ' + key)
      }
      if (entry.name === 'breadcrumb') {
        for (const field of ['label (string, required)', 'href (string, optional)', 'isCurrent (boolean, optional)'])
          assert.ok(text.includes(field), field)
      }
      if (entry.name === 'side-navigation') {
        for (const field of ['label (string, required)', 'href (string, optional)',
          'level (integer, optional)', 'isSelected (boolean, optional)'])
          assert.ok(text.includes(field), field)
      }
      if (entry.name === 'icon-list') {
        assert.ok(text.includes('icon.name (string, required)'))
        assert.ok(text.includes('icon.color (string or null, optional)'))
      }
      if (entry.name === 'collection') {
        assert.ok(text.includes('media.alt (string, conditional)'))
        assert.ok(text.includes('metadata[].label (string, required)'))
        assert.ok(text.includes('metadata[].items (string[], required)'))
      }
      if (entry.name === 'table') {
        for (const field of ['key (string, required)', 'label (string, required)', 'type (string, required)',
          'group (string, optional)', 'isRowHeader (boolean, optional)', 'isSortable (boolean, optional)',
          'sortDirection (string, optional)'])
          assert.ok(text.includes(field), field)
        assert.ok(rows.some(row => row.startsWith('rowsarray') && row.includes('sortValue')))
      }
      for (const { name, trigger, description } of entry.states ?? []) {
        const label = trigger === 'prop' ? 'Property' : trigger === 'interaction' ? 'Interaction' : 'Unspecified'
        assert.ok(rows.includes(name + label + description), path + ' state ' + name)
      }
      for (const [section, records] of Object.entries({
        options: Object.values(entry.options ?? {}), anatomy: entry.anatomy,
        'content-slots': entry.slots, states: entry.states,
      })) {
        assert.equal(ids.get(path).has(section), !!records?.length, path + '#' + section)
        for (const record of records ?? []) assert.ok(text.includes(record.description), path)
      }
    }
    if (path === '/design-data') {
      const guide = content(one('main'))
      assert.ok(guide.includes('usa-table__announcement-region" aria-live="polite"'))
      assert.ok(guide.includes('clicking GDP sorts by State'))
      assert.ok(guide.includes('only the first sortable header') && guide.includes('initialization root'))
      const [args, curl, button] = nodes.filter(n => n.tagName === 'pre')
        .map(content)
      assert.deepEqual(JSON.parse(args), { component: 'button' })
      assert.ok(curl.includes(declarations.button.$id))
      assert.deepEqual(JSON.parse(button), declarations.button)
    }
    for (const node of nodes) {
      if (node.tagName !== 'a' || !attr(node, 'href')) continue
      const url = new URL(attr(node, 'href'), origin + path)
      if (url.origin === origin) links.push(url)
    }
  }
  assert.equal(titles.size, paths.length)
  assert.equal(descriptions.size, paths.length)
  for (const url of links) {
    if (downloads.has(url.href)) continue
    assert.ok(ids.has(url.pathname), url.href)
    if (url.hash) assert.ok(ids.get(url.pathname).has(decodeURIComponent(url.hash.slice(1))), url.href)
  }

  for (const path of ['/mcp', '/mcp/']) {
    const response = await fetch(new URL(path, base), {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    })
    assert.equal((await response.json()).result.tools.length, examples.length, path)
  }
  console.log('Verified crawlable pages, metadata, sitemap, internal links, 404 and MCP routing.')
} finally {
  await server.close()
}
