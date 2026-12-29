# Data visualizations audit

**Aligned** at [a80dc55](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/data-visualizations.json) for [#70](https://github.com/IHIutch/uswds-mcp/issues/70) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58). USWDS publishes guidance and illustrative charts. The declaration preserves that distinction across MCP v2, the download and the reference page. No confirmed mismatch or material unknown remains.

## Format and diagnostics

- `pnpm check:adobe` passed all 47 declarations with `@adobe/design-data-spec` 10.4.0. The [component format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#component-object) requires one object per component, a URI `$id`, unique kebab-case `name`, human-readable `displayName` and `meta.category`. The filename, lookup key and canonical URL ending in `/components/data-visualizations.json` agree. The title and optional `meta.documentationUrl` match the USWDS page. The [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) permits the supplied `$schema` pointer and `specVersion` of `1.0.0-draft`.
- The format's Meta table prints `data visualization` with a space. The schema requires a nonempty string and [SPEC-034](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/registry.md#L55-L62) treats vocabulary matching as advisory. The actual `data-visualization` matches the [registry](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/registry/categories.json#L21) and Spectrum 4.28.1 [Table](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/table.json). Table also illustrates purpose and guideline prose. Its configurable table parts have no counterpart here. No closer guidance-only chart declaration was found in the [catalog](https://github.com/adobe/spectrum-design-data/tree/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components).
- The optional [documentBlocks](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/document-blocks.md) array is nonempty. All three blocks have required nonempty `type` and `content`, use recognized types and include the recommended purpose (SPEC-029).
- `pnpm check:cli` passed with `design-data` 0.65.0 on PATH. Strict dataset validation had zero errors and warnings. The separate audit had zero errors and one advisory for this ID, [SPEC-123](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/behavior-contract.md#exemptions). There is no `accessibility.role`, behavior contract or registered exemption. A role would imply a rendered widget. An exemption could document the absence of interaction if the dataset adopts that registry.

## USWDS evidence

The [site manifest](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/package.json) pins USWDS 3.14.0. The [release packages](https://github.com/uswds/uswds/tree/v3.14.0/packages) and installed `apps/mcp/node_modules/@uswds/uswds/packages` contain no chart component. The [page front matter and scope note](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/data-visualizations/data-visualizations.md#L1-L32) leave package and dependencies blank and explicitly describe the examples as demonstrations.

| Field | Evidence and assessment |
| --- | --- |
| `description`, `documentBlocks[0].content` (purpose) | The page lead describes communicating patterns and relationships. The [simplicity guidance](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/data-visualizations/data-visualizations.md#L36-L41) supports helping readers identify a main finding. |
| `documentBlocks[1].content` (guideline) | Familiar charts, one focus and consistent color summarize those same recommendations. A central theme can include several concepts. The block offers advice without declaring a chart-type enum, series limit or color default. |
| `documentBlocks[2].content` (accessibility) | [Equivalent access and facilitation](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/data-visualizations/data-visualizations.md#L47-L73) support both a written takeaway and accessible values. A table alone loses the narrative. The [line example](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/data-visualizations/data-visualizations.md#L251-L296) pairs a visually hidden table with a summary and distinguishes series with dashes. [Bar guidance](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/data-visualizations/data-visualizations.md#L309-L319) offers texture. These support the non-color recommendation. |

The summary omits axis text, contrast, avoiding hover dependence, manual testing and the limits of hidden tables for complex data. It makes no sufficiency claim. The linked guidance supplies those details. Example SVG visibility and table markup belong to authors. There is no stock implementation, configurable option, anatomy, slot, embedded component reference, state, visibility condition or keyboard behavior to declare. The optional structured accessibility object would describe a specific implementation. No unresolved runtime behavior warranted a browser fixture.

## Reproduce delivery

At the baseline run `pnpm install --frozen-lockfile`, the two checks above and `pnpm docs:test`. The latter passed all 47 canonical downloads and v2 responses. For the focused check, run this from `apps/mcp` after the build. It combines the [discovery assertions](../../apps/mcp/test/server.test.mjs#L31-L44) with the [built preview](../../apps/mcp/scripts/check-docs.mjs#L43-L76) on an ephemeral loopback port.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
try {
  const url = path => new URL(path, server.resolvedUrls.local[0])
  const component = 'data-visualizations'
  const source = JSON.parse(readFileSync(`../../packages/design-data/components/${component}.json`))
  async function rpc(method, params) {
    const response = await fetch(url('/mcp/v2'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
    })
    return (await response.json()).result
  }
  const { tools } = await rpc('tools/list', {})
  const tool = tools.find(t => t.name === 'get_component')
  assert(tool.inputSchema.properties.component.enum.includes(component))
  const result = await rpc('tools/call', { name: tool.name, arguments: { component } })
  assert.deepEqual(result.structuredContent, source)
  assert.deepEqual(JSON.parse(result.content[0].text), source)
  assert.deepEqual(await (await fetch(url(new URL(source.$id).pathname))).json(), source)
  const html = await (await fetch(url('/components/' + component))).text()
  console.log(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1])
} finally {
  await server.close()
}
JS
```

Observed the ID among 47 choices and all three comparisons passed. The built `/components/data-visualizations` main content showed the title, description, “Guidance only”, ID, official guidance and canonical JSON links. Usage preserved the first two blocks in order and Accessibility preserved the third verbatim. Design data showed `get_component`, `/mcp/v2` and the correct component argument. No runtime API was inferred. These observations cover the baseline build, independent of the live deployment.
