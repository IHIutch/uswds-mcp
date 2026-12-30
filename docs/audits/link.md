# Link audit (#84)

**Justified difference** under [#58](https://github.com/IHIutch/uswds-mcp/issues/58). The [declaration at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/link.json) models a native text link with an optional USWDS external indicator and browser-managed visit history. Both differences from Spectrum have implementation evidence. No required failure, misleading claim, delivery discrepancy or material unknown found.

## Format and diagnostics

From the repository root at that revision, run `pnpm install --frozen-lockfile`, then `pnpm check:adobe` and, with Adobe design-data 0.65.0 on PATH, `pnpm check:cli`. The installed @adobe/design-data-spec 10.4.0 validated all 47 components including Link. Strict dataset validation passed without diagnostics. The separate audit passed with three Link advisories.

- SPEC-031 suggests WCAG entries for `accessibility.role`.
- SPEC-035 flags `anatomy[surface].name` outside the registry vocabulary.
- SPEC-073 counts Link among 45 draft anatomies without recorded review.

The [component format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) and [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) require a valid document shape with recognized fields, URI `$id`, unique kebab-case `name` (link), `displayName` (Link) and `meta.category` (navigation). The ID matches the canonical download. The optional documentation URI resolves to [USWDS Link guidance](https://designsystem.digital.gov/components/link/). The web implementation supplies the required platform, componentName (usa-link) and package (@uswds/uswds). Optional UUID, lifecycle, WCAG mappings and review metadata need no invented values.

## Field evidence

Compare [Spectrum Link 4.28.1](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/link.json) with the USWDS 3.14.0 [Twig examples](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-link/src/usa-link.twig), [class rules](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-link/src/styles/_usa-link.scss), [external-link mixin](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/mixins/general/external-link.scss) and [typeset-link mixin](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/mixins/typography/typeset.scss).

- **description, documentBlocks**. Purpose covers navigation to pages, files and fragments. Like Spectrum, the guideline calls for meaningful standalone wording. USWDS adds external destination and new-tab notice. Its guidance also recommends consistent indicators and `rel="noreferrer"`, shown in Twig. The summary is selective. The accessibility block correctly recommends an anchor with href, visible focus, equivalent hover cues and Enter testing. Hover color and focus outline are distinct stock cues.
- **options.isExternal**. The camelCase boolean uses the required prefix. False by default matches plain `.usa-link`. True requests `.usa-link--external` independently of URL origin. Both external examples use the class, only one sets `target="_blank"`. Authors still supply href, target and rel. Neither declaration exposes href as a design option. Adobe allows platform details to stay in markup. The alternate dark-background icon treatment (`.usa-link--alt`) is outside this compact model. Spectrum's variant, quiet, standalone and static color inputs belong to its own implementation.
- **anatomy, slots, references**. Required surface contains required label and optional icon, corresponding to the anchor, its text and CSS-generated launch mark. Spectrum uses container and text with a conditional focus indicator. USWDS draws focus on the surface. `anatomy[icon].presentWhen.options.isExternal` correctly gates the ::after mark. The ::before screen-reader label varies with target and needs no author fill. The unique `slots[label].part` resolves to label (SPEC-104). Spectrum has no separate slot. Required label anatomy conveys the text requirement even though slot multiplicity is unspecified. No collection, accepts list or embedded component reference applies (SPEC-106). The mark needs no nested Icon instance.
- **states**. Hover and focus are interactions. Focus describes keyboard use, equivalent to Spectrum keyboard-focus in the [Adobe state vocabulary](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/state-model.md). CSS uses the broader :focus selector, including scripted focus. USWDS also styles :active (Spectrum down), omitted from this non-exhaustive list. The visited description assigns recognition to the browser. Its optional trigger is correctly left unspecified. Stock :visited sets the visited color, while Twig's visited color utility illustrates appearance only. No caller-set visited flag or Link script is involved.
- **accessibility**. Role link, navigate intent, default focusability and keyboard activation match Spectrum and native anchors with href. Styling alone supplies none of these semantics. The examples' placeholder JavaScript URLs do not demonstrate navigation, so the check below uses real fragments.

## Focused browser check

Serve a temporary directory on loopback port 24885 with `dist` pointing to `apps/mcp/node_modules/@uswds/uswds/dist`. Use this index with no script.

```html
<link rel="stylesheet" href="/dist/css/uswds.min.css">
<body class="padding-4">
<a class="usa-link" href="#one">One</a>
<a class="usa-link usa-link--external" href="#two">Two</a>
<a class="usa-link usa-link--external" target="_blank" href="#three">Three</a>
<p id="one">First</p><p id="two">Second</p><p id="three">Third</p>
```

In Chromium 152, Tab twice focused One then Two with a 4px solid outline. Enter on Two changed the same tab's hash to #two. Calling `document.links[0].focus()` also drew the outline. Inspect computed ::before content and ::after mask-image. One had neither. Two and Three both used launch.svg, with “External.” and “External, opens in a new tab.” respectively. These observations cover generated CSS, not spoken output. Visit history was assessed from the selector and ownership in source, without attempting to read browsing history.

## MCP v2 and reference

Run `pnpm docs:build` at the root. Inspect the main content of `apps/mcp/docs/.vitepress/dist/components/link.html` for /components/link. The description, guidance and download links, usage blocks, boolean default, required parts, conditional icon, label slot, three state descriptions and triggers (visited shows Unspecified), accessibility prose and table, package, version and v2 example agree. The page summarizes anatomy without spelling out contains or the same-name slot binding. JSON retains both.

For the direct equivalent of the v2 discovery and download checks, run the following in `apps/mcp` after building. Observed one tool, 47 choices including link, HTTP 200 for the canonical path and all three deep comparisons passed.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const server = await createServer({ mode: 'test', server: { port: 24884, strictPort: true } })
await server.listen()
const client = new Client({ name: 'audit', version: '1' })
try {
  const base = server.resolvedUrls.local[0]
  await client.connect(new StreamableHTTPClientTransport(new URL('/mcp/v2', base)))
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(t => t.name), ['get_component'])
  const ids = tools[0].inputSchema.properties.component.enum
  assert.equal(ids.length, 47)
  assert(ids.includes('link'))
  const result = await client.callTool({ name: 'get_component', arguments: { component: 'link' } })
  const source = JSON.parse(readFileSync('../../packages/design-data/components/link.json'))
  const download = await fetch(new URL('/design-data/components/link.json', base))
  assert.equal(download.status, 200)
  for (const value of [result.structuredContent, JSON.parse(result.content[0].text), await download.json()]) {
    assert.deepEqual(value, source)
  }
} finally {
  await client.close()
  await server.close()
}
JS
```
