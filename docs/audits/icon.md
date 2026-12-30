# Icon audit

**Aligned** at [a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/icon.json) for [#77](https://github.com/IHIutch/uswds-mcp/issues/77) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58). The seven integers describe explicit modifiers. Omitting the modifier lets the icon scale with text. The caller selects the sprite fragment and decides whether the graphic conveys information. No required violation, misleading claim, delivery discrepancy or material unknown found.

## Format and diagnostics

At the pinned checkout, run `pnpm install --frozen-lockfile`, `pnpm check:adobe` and, with Adobe `design-data` 0.65.0 on PATH, `pnpm check:cli`. Both checks passed with installed `@adobe/design-data-spec` 10.4.0. All 47 components passed schema validation including anatomy and states. Strict dataset validation returned no errors or warnings. The separate component audit returned no errors.

- The [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [component format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) require a declaration object with a URI `$id`, unique kebab-case `name` (`icon`), `displayName` (Icon) and `meta`. The ID resolves to the catalog download in the build. `meta.documentationUrl` targets [USWDS Icon](https://designsystem.digital.gov/components/icon/). `meta.category` groups it under typography, consistent with its inline sizing. The v0 schema URI and optional `specVersion` string `1.0.0-draft` pass.
- Advisory only — SPEC-035 flags `anatomy[0].name` (`symbol`) outside Spectrum's vocabulary, SPEC-073 includes Icon among 45 draft anatomies, and SPEC-123 finds no `accessibility.role`, behavior contract or exemption. The accessibility document block is prose. A single exposed role would miss the decorative case.
- [Spectrum 4.28.1](https://github.com/adobe/spectrum-design-data/tree/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components) has no standalone Icon declaration. Its [Action Button](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/action-button.json) conditions its icon part on `isPending: false`. That condition belongs to the host. Apply the format directly to the standalone graphic.

## Field evidence

| Declaration | USWDS 3.14.0 and interpretation |
| --- | --- |
| `implementations[0]`, `options.size` | [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-icon/src/styles/_usa-icon.scss) defines web class `.usa-icon` in `@uswds/uswds`, inline-block with currentColor fill and 1em width and height. Its loop produces square `.usa-icon--size-N` modifiers for exactly 3 through 9 spacing units. The integer type and exhaustive list of objects each carrying a numeric `value` match. Adobe permits omitted `default`. No integer describes the unmodified [font-relative example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-icon/src/usa-icon--sizes/usa-icon--sizes.twig). |
| `anatomy[0]`, absent `slots` and component references | The [template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-icon/src/usa-icon.twig#L10-L12) places a `use` inside the SVG. The author supplies the sprite URL and item ID through `href`. The referenced symbol lives in the sprite. Required `symbol` represents the visible glyph across sizes and does not require a literal inline `<symbol>`. Its unique kebab-case name and unconditional presence satisfy the [anatomy format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md). Selecting an asset needs neither a child component nor an arbitrary content slot. SPEC-104 and SPEC-106 have no references to resolve. |
| `description`, `documentBlocks[0..1]`, absent states and conditions | Familiar symbols reinforce actions or status. Pairing ambiguous symbols with text follows [usage guidance](https://designsystem.digital.gov/components/icon/#guidance). The gallery's filter and copy interactions belong to the demo. The SVG has no independent interaction, visibility transition or state-dependent part. |
| `documentBlocks[2]` | [Accessibility guidance](https://designsystem.digital.gov/components/icon/#accessibility) distinguishes redundant graphics from information or functionality missing from surrounding text. The size examples hide redundant images with `aria-hidden="true"` and `focusable="false"` even with `role="img"`. For a meaningful standalone graphic, omit hiding and supply descriptive text, e.g. a title referenced by `aria-labelledby`. Hiding affects exposure while the glyph remains drawn. |

The declaration leaves the 1em fallback, exact `use[href]` syntax, accessible naming example and USWDS minimum 3:1 contrast against the background to the linked guidance. These are useful details for implementers. The summary specifies no conflicting default, rendering recipe or threshold.

## Focused browser check

Serve the installed USWDS 3.14.0 `dist` directory and this HTML from one loopback origin on an ephemeral port. Load `/css/uswds.min.css`. Inside a `main` with `font-size:20px`, put “Next”, the first SVG below, seven copies adding one class each from `usa-icon--size-3` through `usa-icon--size-9`, then the second SVG.

```html
<svg class="usa-icon" role="img" focusable="false" aria-hidden="true">
  <use href="/img/sprite.svg#arrow_forward"></use>
</svg>
<svg class="usa-icon" role="img" focusable="false" aria-labelledby="t">
  <title id="t">Forward</title>
  <use href="/img/sprite.svg#arrow_forward"></use>
</svg>
```

Chrome 159 returned equal SVG client widths and heights of 20, 24, 32, 40, 48, 56, 64, 72 and 20 CSS pixels in order. Every `use.getBBox().width` was positive. Playwright's `main` ARIA snapshot contained “Next” and one image named “Forward”. This checks browser exposure only.

## MCP v2 and generated reference

Run `pnpm build`, then from `apps/mcp` use Node 24 ESM and Vite's `preview({mode:'test', preview:{host:'127.0.0.1',port:0}})`. Use `server.resolvedUrls.local[0]` as the origin. These direct checks exercised the baseline build only.

1. POST JSON-RPC 2.0 requests with an ID to `/mcp/v2`, content type JSON and `Accept: application/json, text/event-stream`. With `tools/list` and empty params, the only tool was `get_component` and `inputSchema.properties.component.enum` included `icon`.
2. Send `tools/call` with params `{"name":"get_component","arguments":{"component":"icon"}}`. Node strict deep equality passed separately against parsed `packages/design-data/components/icon.json` for `result.structuredContent`, `JSON.parse(result.content[0].text)` and the parsed GET of the [canonical download](https://uswds-mcp.com/design-data/components/icon.json) path on that origin.
3. Open [the reference](https://uswds-mcp.com/components/icon) at the same local origin. Chrome's rendered main content showed Icon, the summary, both Usage blocks, integer size with all seven values and spacing-unit explanation, required symbol with its description, the full accessibility block, USWDS 3.14.0 class and package, JSON links and the correct v2 call. No invented default or additional state appeared. Close the browser and preview server.
