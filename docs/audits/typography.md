# Typography audit

**Disposition — Justified difference.** The [declaration at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/typography.json) describes how to set readable text across a page. Spectrum models individual text styles. USWDS gives authors several ways to apply this guidance, so a shared component API would imply ownership and defaults that the guidance does not have. All applicable format and MCP v2 delivery checks passed. No confirmed mismatch or material unknown remains for [#104](https://github.com/IHIutch/uswds-mcp/issues/104) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58).

## Required rules and advisory

- `pnpm check:adobe` passed all 47 declarations against installed `@adobe/design-data-spec` 10.4.0. The [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#required-fields) require a URI `$id`, unique kebab-case `name`, string `displayName` and `meta` with `category`. The canonical [JSON URI](https://uswds-mcp.com/design-data/components/typography.json), `typography`, `Typography` and `meta.category = typography` satisfy these. Optional `meta.documentationUrl` points to the official guidance. The canonical `$schema`, `specVersion` of `1.0.0-draft`, description and blocks are allowed. No undeclared top-level keys appeared.
- Optional [documentBlocks](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/document-blocks.md) must be nonempty when present. All three have recognized, nonempty `type` and nonempty `content`.
- `pnpm check:cli` passed with Adobe [design-data 0.65.0](https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0). Strict dataset validation returned no errors or warnings. The separate audit had no errors and one Typography warning, **SPEC-123**, for no `accessibility.role`, behavior contract or exemption. A prose topic has no element to receive a role. An explicit guidance exemption could clarify intent for tooling. Adding a heading role would incorrectly classify paragraphs and supporting text.

## Field evidence

| Field | Assessment |
| --- | --- |
| `description`, `documentBlocks[0]` (purpose) | Legibility, scanning and hierarchy match the [3.14.0 headings example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-type-setting/src/usa-type-setting--headings.twig). It uses a page heading, intro, nested heading levels, paragraphs and lists. [Prose Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-prose/src/styles/_usa-prose.scss) styles existing paragraphs and h1–h6. Authors supply the semantic order. |
| `documentBlocks[1]` (guideline) | Official [measure guidance](https://designsystem.digital.gov/components/typography/#measure-line-length) gives 45–90 characters and targets 66 for long text. [Line height](https://designsystem.digital.gov/components/typography/#line-height) generally increases for longer lines. The target is approximate. In 3.14.0 the [measure utility](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-utilities/src/styles/rules/measure.scss) sets max-width using [font-relative widths](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/tokens/font/measure.scss). The [theme](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/settings/_settings-typography.scss) defaults to measure 4 and body line height 5. The [example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-type-setting/src/usa-type-setting--line-length.twig) labels 68ex as 75 characters. Neither implies a fixed 66-character limit. |
| `documentBlocks[2]` (accessibility) | [Font size guidance](https://designsystem.digital.gov/components/typography/#font-size) recommends at least 16 effective pixels for most body copy, with exceptions. [Scale step 5](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/tokens/font/type-scale.scss) is 16px. The theme respects user font size by default. Meaningful heading order, sufficient contrast and checking enlargement are author responsibilities consistent with [semantic relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships), [contrast](https://www.w3.org/TR/WCAG22/#contrast-minimum) and [resizing](https://www.w3.org/TR/WCAG22/#resize-text). The block makes no automatic compliance claim. |

Spectrum Design Data 4.28.1 [Body](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/body.json) and [Heading](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/heading.json) share the typography category. Both model script, size, emphasis and family options, a required container holding required text, and `accessibility.focusable: false`. Heading adds weight. These examples illustrate optional modeling choices.

- `implementations` and `options` would need a specific implementation with caller inputs. Theme settings, utility classes and prose markup do not form a single Typography instance with enumerated choices or defaults.
- `anatomy`, `slots` and embedded references have no common owner. The headings example composes ordinary HTML. It does not require callers to fill a Typography slot or instantiate another catalog entry.
- No `states`, visibility conditions, keyboard behavior or structured `accessibility` contract apply. Actual elements determine semantics and focus. No unresolved interaction or responsive claim required a browser fixture. The live recommendations above supplement the pinned code. Exact line counts, contrast and readability at zoom depend on the consuming page.

## Reproduce the delivery checks

At the audited revision with Node 24.22.0 and the Adobe CLI on PATH, run the following from the repository root. This focused equivalent of the server discovery and docs tests uses the built site on an ephemeral loopback port and calls only MCP v2.

```sh
pnpm install --frozen-lockfile
pnpm check:adobe
pnpm check:cli
pnpm --filter uswds-mcp run build
cd apps/mcp
node --input-type=module <<'JS'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const source = JSON.parse(
  readFileSync('../../packages/design-data/components/typography.json'),
)
const server = await preview({ mode: 'test', preview: { host: '127.0.0.1', port: 0 } })
try {
  const base = server.resolvedUrls.local[0]
  const rpc = async (method, params) =>
    (
      await (
        await fetch(new URL('/mcp/v2', base), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
          },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        })
      ).json()
    ).result
  const { tools } = await rpc('tools/list', {})
  const ids = tools.find((t) => t.name === 'get_component').inputSchema.properties
    .component.enum
  assert(ids.includes('typography'))
  const r = await rpc('tools/call', {
    name: 'get_component',
    arguments: { component: 'typography' },
  })
  for (const x of [
    r.structuredContent,
    JSON.parse(r.content[0].text),
    await (await fetch(new URL(new URL(source.$id).pathname, base))).json(),
  ])
    assert.deepEqual(x, source)
  console.log(base, ids.length, 'passed')
} finally {
  await server.close()
}
JS
```

Both POSTs and the download returned HTTP 200. Discovery included `typography` among 47 IDs. All three deep comparisons passed against the source. The download used the canonical path on the baseline build, independent of later deployments.

Inspect the main content of `docs/.vitepress/dist/components/typography.html` from `apps/mcp` after the build. The [reference page](https://uswds-mcp.com/components/typography) showed **Typography**, the description, **Guidance only**, the ID and official guidance link. **Usage** preserved purpose and guideline in order, and **Accessibility** preserved the final block verbatim. **Design data** showed `get_component` on `/mcp/v2` with `{"component":"typography"}`. Both JSON links used the canonical path. No extra options, states or runtime promises appeared.
