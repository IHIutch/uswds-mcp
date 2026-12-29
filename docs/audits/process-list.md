# Process list audit

**Disposition — Justified difference.** [#89](https://github.com/IHIutch/uswds-mcp/issues/89) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58). The [declaration at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/process-list.json) describes a static sequence. USWDS generates the number for each step. Spectrum's [Steplist 4.28.1](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/steplist.json) shares the collection pattern but tracks progress and supports navigation. No confirmed format, semantic or v2 delivery mismatch.

## Required checks and advisories

From the baseline root with Node 24.22.0, run `pnpm install --frozen-lockfile`, `pnpm check:adobe` and, with Adobe design-data 0.65.0 on PATH, `pnpm check:cli`.

- **Required checks passed.** Installed @adobe/design-data-spec 10.4.0 validated all 47 components including this one. CLI strict dataset validation returned no errors or warnings. The separate audit returned no errors. The [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) require a URI `$id`, unique kebab-case `name` within the dataset, `displayName` and `meta` with category. The canonical download URI, `process-list`, “Process list” and `containers` satisfy these. The documentation URI points to the official component. No extra top-level fields. The optional web implementation supplies platform, componentName (`usa-process-list`, the root class) and package (@uswds/uswds).
- **Advisories only.** SPEC-035 flags `anatomy` names `list` and `marker` outside Spectrum's vocabulary. Both have descriptions. SPEC-073 includes this entry among 45 with draft anatomy. SPEC-123 finds no `accessibility.role`, behavior contract or exemption. The accessibility block in `documentBlocks` is prose, so consumers cannot retrieve a structured role from it.

## Field evidence

- **Purpose and guidance.** `description` and `documentBlocks` cover an ordered overview, short headings, optional details and directing users to a step indicator for current position. [USWDS guidance](https://designsystem.digital.gov/components/process-list/#guidance) recommends high-level sequential stages, parallel headings, three to ten steps and appropriate heading levels. The declaration omits the editorial range and parallel phrasing. The [3.14.0 templates](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-process-list/src) show three steps without enforcing a count. One is the declaration's structural minimum, with no maximum. Neither boundary promises an editorial recommendation.
- **Repeated input.** Like Steplist's `items`, `options.items` is an array of objects. Its camelCase key, `minItems: 1` and `items.required: ["heading"]` describe a nonempty sequence with one string label per entry. `items.properties.content` is an optional string describing supporting content. The [default Twig](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-process-list/src/usa-process-list.twig) places an h4, paragraph and nested ul together inside the first li. The string abstracts rich content without specifying HTML parsing or a typed child tree. No enum, default or caller-supplied number is implied. [Custom sizing](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-process-list/src/usa-process-list--custom-sizing.twig) uses utility classes without establishing a size option.
- **Ownership and references.** `slots[0]` is the unique `default` collection, with `collection: items`, `part: item` and `min: 1`. Under [SPEC-104](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#the-part-link) the parent `list` hosts this one collection. Each entry repeats its own `item`, just as Steplist repeats `step`. All [anatomy](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md) `contains` links resolve. Each item owns required marker and heading plus optional content. Native list markup and free-form body content require no embedded catalog component, `accepts` restriction or separate body collection.
- **Semantics.** The [no-text example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-process-list/src/usa-process-list--no-text.twig) keeps a p with the heading class and drops the body. Required `heading` means the step name, without guaranteeing an accessibility-tree heading. The page-outline advice follows official guidance. The ol/li structure carries order. The [stories](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-process-list/src/usa-process-list.stories.js) render static markup. There is no intrinsic focus target, activation, orientation switch, disabled or current/completed state to import from Steplist's options and keyboard intents.
- **Generated parts and conditions.** [3.14.0 Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-process-list/src/styles/_usa-process-list.scss) resets `usa-numbered-list` on the list and increments and displays it on each item's `::before`. This supports the required visual marker and slot description. The final item's left border becomes transparent via `:last-child`. Steplist models a track explicitly. Here the connector is border styling derived from position. Its omission loses a visual detail without hiding an input or requiring `states` or `presentWhen`. Body presence depends on supplied content.

## Reproduce delivery and rendering

Focused equivalents of the server discovery and docs checks, restricted to MCP v2. Run `pnpm --filter uswds-mcp generate`, then `cd apps/mcp` and `pnpm exec vite build` (includes the reference build). Run this with `node --input-type=module` from that directory. The preview used an ephemeral loopback port. Both POSTs and both GETs returned 200. Discovery exposed only get_component, included the ID, and all three comparisons passed.

```js
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
const source = JSON.parse(readFileSync('../../packages/design-data/components/process-list.json'))
const server = await preview({ mode: 'test', preview: { host: '127.0.0.1', port: 0 } })
const url = path => new URL(path, server.resolvedUrls.local[0])
async function rpc(method, params = {}) {
  const res = await fetch(url('/mcp/v2'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  assert.equal(res.status, 200)
  return (await res.json()).result
}
try {
  const { tools } = await rpc('tools/list')
  assert.deepEqual(tools.map(t => t.name), ['get_component'])
  assert(tools[0].inputSchema.properties.component.enum.includes('process-list'))
  const r = await rpc('tools/call', {
    name: 'get_component', arguments: { component: 'process-list' },
  })
  assert.deepEqual(r.structuredContent, source)
  assert.deepEqual(JSON.parse(r.content[0].text), source)
  const download = await fetch(url(new URL(source.$id).pathname))
  assert.deepEqual(await download.json(), source)
  assert.equal((await fetch(url('/components/process-list'))).status, 200)
} finally {
  await server.close()
}
```

- **Built reference.** Open `/components/process-list` on that preview before closing it, or inspect `docs/.vitepress/dist/components/process-list.html`. Chrome and the generated main element showed the usage and accessibility prose, required string heading and optional string content, nested list → item → marker/heading/content with matching badges, automatic numbering, repetition and minimum one. The slot conveys the minimum once. Package, class, version, guidance and download links and v2 argument agree with the source.
- **Stock browser check.** In Chrome 159 load `dist/css/uswds.min.css` from the installed @uswds/uswds package and concatenate the default, no-text and custom-sizing Twig files above as HTML in that order, without scripts. Inspect rendered text via DevTools Protocol `DOMSnapshot.captureSnapshot` with `computedStyles: []` and map `documents[0].layout.text` through `strings`. The short runs were 1, three bullets, 2, 3, then 1–3 twice. Computed item borders were blue, blue, transparent per list. Playwright `body.ariaSnapshot()` showed three lists with three direct list items each, level-four headings in the first and third, and paragraphs in the second. This checks generated numbering and semantic ownership only. It does not establish how every screen reader announces generated text. No material question remains for this review.
