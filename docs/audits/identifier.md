# Identifier audit · #79

**Disposition — Mismatch.** The declaration requires the identity and link-list parts but permits both to be empty. The guidance also leaves readers without the rules for retaining the standard content. MCP v2 and the reference page faithfully convey that limitation.

Reviewed [the declaration at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/identifier.json) against [#79](https://github.com/IHIutch/uswds-mcp/issues/79) and [#58](https://github.com/IHIutch/uswds-mcp/issues/58). Field selectors below use part and slot names.

## Required content

1. **`slots[identity].min` and `slots[link-list].min` are absent.** Under [Adobe slot cardinality](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#slots), zero fills are valid for each. Anatomy requires the hosts only. A generator can therefore supply an empty identity and empty navigation while satisfying every declared minimum. The [3.14.0 template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-identifier/src/usa-identifier.twig) always lays out domain, official attribution with linked parent, and required-links navigation. All [eight content fixtures](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-identifier/src/content) populate both. Set `min: 1` on each existing grouped slot and describe its required contents. Seven destinations belong in the list, which is one fill at this granularity. To reproduce, compare the two omitted minima with `anatomy[].required` and the populated identity and seven list items in the browser check below.
2. **`documentBlocks[guideline].content` and `slots[link-list].description` understate what to retain.** Placement below the footer, avoiding duplication and maintaining links agree with [USWDS usability guidance](https://designsystem.digital.gov/components/identifier/#usability-guidance-identifier). But “Agency information and policy links” allows a reader to substitute a partial list. Likewise, `anatomy[usagov].required: false` accurately describes the template switch but appears as unqualified “Optional” on the page. A reader could drop the services section as an ordinary customization. [USWDS implementation guidance](https://designsystem.digital.gov/components/identifier/#using-the-identifier-component) calls for keeping the whole component except where specified, preserving standard labels and replacing placeholder destinations. Add that rule and the standard list to the guidance, including USA.gov by default. Keep the template condition distinct from usage advice. Reproduce by comparing Usage and Content slots below with [default content](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-identifier/src/content/usa-identifier.json) and toggling only `usagov.display`. Every shipped example sets it true.

The standard list comprises About (highest parent's official acronym and About page), Accessibility statement (site first, parent fallback), FOIA requests, No FEAR Act data, Office of the Inspector General and Performance reports (parent resources), and Privacy policy (most site-specific). USA.gov is a separate services link. The Spanish examples use `https://www.usa.gov/es/`. The fixture URLs include placeholders and are unsuitable as production defaults.

## Format and field evidence

- At the reviewed commit, ran `pnpm install --frozen-lockfile`, `pnpm check:adobe` and `pnpm check:cli` with `design-data 0.65.0` on PATH. Installed `@adobe/design-data-spec 10.4.0` validated all 47 component declarations including Identifier. Strict dataset validation had no warnings or errors. The separate component audit passed with advisories for Identifier — SPEC-035 for vocabulary (`masthead`, `logo`, `identity`, `link-list`, `usagov`), SPEC-073 for draft anatomy and SPEC-123 for no role, behavior contract or exemption. None is a required schema failure.
- [Schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) — canonical URI `$id`, unique kebab-case `name`, `displayName` and `meta.category` are present. Navigation fits the agency destinations. The optional documentation URI points to the official guidance. No extraneous top-level fields. `implementations[0]` supplies platform `web`, component name `usa-identifier` and package `@uswds/uswds`, matching the shipped root class and package. A UUID and import path are optional here.
- `description` and purpose correctly identify the operating agency. The six named parts mirror the outer group, masthead with logo and identity, navigation list and services section. Both `contains` lists resolve. Each of the four unique slots attaches to its namesake part. The optional logo slot allows multiple fills. [Stories](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-identifier/src/usa-identifier.stories.js) demonstrate no logo, one or two logos, Spanish content and a taxpayer disclaimer. Useful missing guidance includes using the agency itself on its principal site, highest parent first for multiple agencies, omitting a redundant footer logo, using Spanish for Spanish sites and appending a separate taxpayer sentence when applicable. The disclaimer defaults off. These are content decisions within the existing slots.
- [Spectrum Link 4.28.1](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/link.json) illustrates purpose and guideline blocks, required container and text, and a conditional focus indicator. It models one focusable link with activation, hover, down and keyboard focus. Identifier groups native anchors and landmarks. `accessibility.intents: ["navigate"]` fits their purpose. Giving the outer div Link's role or focus behavior would misrepresent it. No embedded `component` or `accepts` references are declared or required. The grouped content includes text and lists alongside anchors styled with `usa-link`.
- No component-level options, states or `presentWhen` predicates are necessary to explain the stock behavior. Twig checks parent or agency logo data, adds a second logo for an agency logo, and gates the disclaimer and services on their display flags. These are example inputs. [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-identifier/src/styles/_usa-identifier.scss) controls theme settings and list columns (two at tablet, four at desktop). There is no Identifier interaction script or responsive removal of required links.
- `documentBlocks[accessibility]` correctly calls for labels, logo alternatives and SVG image roles. [Official accessibility guidance](https://designsystem.digital.gov/components/identifier/#accessibility-identifier) is more specific about using labeled section/nav elements and agency shortname plus “logo”. Twig uses agency names in alt text and hides the English prefix “An” from assistive technology. The declaration does not prescribe the wrong name or a single root landmark.

## Delivery and focused reproduction

Run `pnpm docs:build` at the baseline. From `apps/mcp`, use `node --input-type=module` with the following direct check. This uses the [server test's isolated Vite setup](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/apps/mcp/test/server.test.mjs#L25-L44) and the canonical path from the [docs check](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/apps/mcp/scripts/check-docs.mjs). Results concern the built baseline, independent of the live deployment.

```js
import { createServer } from 'vite'
import { readFileSync as read } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import Twig from 'twig'
const server = await createServer({
  mode: 'test',
  server: { port: 0 },
  logLevel: 'error',
})
await server.listen()
const base = server.resolvedUrls.local[0]
console.log(base)
const source = JSON.parse(
  read('../../packages/design-data/components/identifier.json'),
)
async function rpc(method, params = {}) {
  const r = await fetch(new URL('/mcp/v2', base), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  return (await r.json()).result
}
const { tools } = await rpc('tools/list')
console.log(
  tools.map((t) => t.name),
  tools[0].annotations,
  tools[0].inputSchema.properties.component.enum.length,
)
assert(tools[0].inputSchema.properties.component.enum.includes('identifier'))
const result = await rpc('tools/call', {
  name: 'get_component',
  arguments: { component: 'identifier' },
})
for (const x of [
  result.structuredContent,
  JSON.parse(result.content[0].text),
  await (await fetch(new URL(new URL(source.$id).pathname, base))).json(),
])
  assert.deepEqual(x, source)
console.log('parity OK')
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage()
await p.goto(new URL('/components/identifier.html', base).href)
console.log(await p.locator('main').innerText({ timeout: 4000 }))
const root = 'node_modules/@uswds/uswds/',
  dir = root + 'packages/usa-identifier/src/'
const template = Twig.twig({ data: read(dir + 'usa-identifier.twig', 'utf8') })
for (const variant of [
  '',
  '~multiple-logos',
  '~no-logos',
  '~taxpayer-disclaimer',
  '~lang-es',
  'off',
]) {
  const d = JSON.parse(
    read(
      dir +
        'content/usa-identifier' +
        (variant === 'off' ? '' : variant) +
        '.json',
    ),
  )
  if (variant === 'off') d.usagov.display = false
  await p.setContent(template.render(d))
  await p.addStyleTag({ path: root + 'dist/css/uswds.min.css' })
  console.log(
    variant,
    await p.locator('img').count(),
    await p.locator('nav li').count(),
    await p.locator('section').count(),
    await p.locator('.usa-identifier__identity').innerText(),
  )
  if (!variant) console.log(await p.locator('body').ariaSnapshot())
}
await browser.close()
await server.close()
```

- Discovery returned one read-only tool, `get_component`, with `identifier` among 47 enum values. Both result forms and the [canonical download](https://uswds-mcp.com/design-data/components/identifier.json) matched the source by deep equality.
- In Chrome, the built [reference page](https://uswds-mcp.com/components/identifier) preserved the description, purpose, guideline, six part descriptions and required flags, four slot descriptions, accessibility text, navigate action, package/version and v2 example. The Anatomy list nests `masthead`, `link-list` and `usagov` under `container`. The `masthead` entry groups `logo` and `identity`.
- Chrome exposed nested Agency identifier and Agency description regions, Important links navigation with seven list items, and a separate U.S. government information and services region. The accessible text omitted “An”. Default, multiple and no-logo cases rendered 1, 2 and 0 images. The disclaimer followed attribution and Spanish changed the identity text. Turning services off reduced three sections to two while retaining all seven links. This checks structure and accessible names only. No material behavior remains unresolved for this review.
