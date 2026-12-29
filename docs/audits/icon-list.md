# Icon list audit

**Disposition — Mismatch.** The declaration makes list and item colors sound independently configurable. Stock USWDS limits list colors and gives a supported list color precedence over an explicit item color. The schema and MCP v2 delivery checks passed.

Reviewed [#78](https://github.com/IHIutch/uswds-mcp/issues/78) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58) at [a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/icon-list.json). All checks below use that checkout, the frozen lockfile and stock USWDS 3.14.0.

## Color findings

The [Twig template][twig] puts `usa-icon-list--{color}` on the list and `text-{color}` on each icon wrapper with a truthy item color. [Sass][sass] generates list modifiers from enabled project colors. In the installed package's `dist/css/uswds.css`, line 4982 sets `.usa-icon-list--primary .usa-icon-list__icon` to `#005ea2`. Its two classes outrank the single `.text-red` at line 16522 even though that rule comes later.

| Field | Observed claim and consumer impact | Smallest correction |
| --- | --- | --- |
| `options.color.description` | “USWDS color token” includes tokens like `red` that work for text but have no list modifier. A consumer can request red across the list and get ordinary text color instead. | Specify an enabled theme or state color with a generated list modifier, such as `primary`. |
| `options.items.items.properties.icon.properties.color.description` | The omission/null inheritance advice is correct, but implies an explicit token can change one icon on a colored list. A red exception on a primary list stays blue, erasing the intended distinction. | Say that item color uses a text utility. Omit the list modifier for mixed colors because a stock list color wins over that utility. |

### Reproduce both findings

Serve the package's `dist` assets on loopback and load `/css/uswds.css`. Render [usa-icon-list.twig][twig] with `img_path: "/img"` and the following `items` three times, changing only the root options as shown. Inspect each SVG with `getComputedStyle(svg).color` in DOM order. The table gives the browser results in hex.

```json
[
  {"icon":{"name":"check_circle"},"content":"Item 0"},
  {"icon":{"name":"check_circle","color":null},"content":"<h3 class=\"usa-icon-list__title\">Title</h3><p>Paragraph</p>"},
  {"icon":{"name":"check_circle","color":"red"},"content":"Item 2"}
]
```

| Root options | Omitted | Null | Explicit red |
| --- | --- | --- | --- |
| `{}` | #1b1b1b | #1b1b1b | #e52207 |
| `{"color":"primary","size":"lg"}` | #005ea2 | #005ea2 | #005ea2 |
| `{"color":"red"}` | #1b1b1b | #1b1b1b | #e52207 |

Compare rows one and three for the unsupported modifier and the last column of rows one and two for precedence. The size rules change dimensions only. The isolated browser fixture loaded the stock CSS and sprite with fallback fonts. Measurements concern computed styles and the accessibility tree, not glyph metrics or screen reader certification.

## Format and field evidence

- **Required checks.** After `pnpm install --frozen-lockfile`, `pnpm check:adobe` validated all 47 declarations against installed `@adobe/design-data-spec` 10.4.0. With `design-data` 0.65.0 on PATH, `pnpm check:cli` passed strict dataset validation without errors or warnings and the separate audit without errors. The [schema][schema] and [format][format] require a URI `$id`, unique kebab-case `name`, `displayName` and `meta` with category. The canonical JSON URI, `icon-list`, Icon list and `containers` satisfy these. The optional documentation URI resolves to [USWDS guidance][guide]. The schema URI and draft version match the pinned example. No unknown top-level keys. The web implementation supplies platform, component name and package, matching `ul.usa-icon-list` in `@uswds/uswds`.
- **Advisories only.** SPEC-035 flags `anatomy[0].name` (`list`) outside Spectrum vocabulary. SPEC-073 includes this entry among draft anatomies. SPEC-123 reports no role, behavior contract or exemption. The native list is meaningful, review status is editorial and structured accessibility metadata is optional. None is a required format failure.
- **Composition.** [Spectrum 4.28.1 List view][spectrum] uses an object array, required row label, a default collection slot repeating `list-item` under a container and embedded parts such as Checkbox. Here `options.items` requires each object to have `icon` with string `name` and string `content`. The [examples][examples] show repeated and differing symbols, simple text, HTML headings and paragraphs. Twig maps one entry to one `li`, with a wrapper containing the sprite SVG followed by a content div. Optional `icon.utilities` goes on the SVG, and `icon.name` selects the sprite fragment. Asset path is integration context. No fixed symbol or utility default is implied.
- **Ownership.** Required `anatomy` follows `list → item → (icon, content)`. The unique `slots[0]` named `default` repeats the declared `item` under its sole parent `list` from the array `items` (SPEC-104). Its minimum of one agrees with `minItems`, with no upper bound. This is a useful authoring constraint even though Twig can loop zero times. No independent fills or `accepts` are needed. `anatomy[2].component` resolves to the distinct, active [Icon declaration](../../packages/design-data/components/icon.json) (SPEC-106). It identifies the nested `usa-icon`, without importing standalone sizing or semantics.
- **Sizing and conditions.** The three option keys are camelCase. String tokens suit a theme-dependent build. Without `size`, Sass uses the theme body size. The `lg` example increased SVG width from 24 to about 35 px and plain content from 16.96 to 23.36 px. The title grew while the direct paragraph stayed 16.96 px, consistent with [Sass][sass]. The short size description summarizes scaling. Responsive prefixes are CSS variants outside Twig's single size input. Optional title markup belongs inside rich content. Neither needs a runtime state. Unlike Spectrum's selectable rows, this template has no selection, drag, keyboard handler, conditional parts or JavaScript state. Color and size change styling only.
- **Guidance and accessibility.** The description and purpose/guideline blocks match [USWDS recommendations][guide] for scannable features and nonsequential tasks. Ordered lists are an alternative for sequences. The accessibility block correctly keeps meaning in words and recommends contrast. Twig always hides the redundant SVG with `aria-hidden="true"` despite `role="img"`. The browser tree exposed lists, list items, text, heading and paragraph without image nodes. For an exposed icon the guidance describes removing the hiding attribute and connecting `aria-labelledby` to a descriptive SVG title. That requires custom markup. The stock template has no informative-icon switch, so its absence from options is appropriate.

## MCP v2 and reference page

Ran `pnpm build` and equivalent direct checks using the packaged Worker. From `apps/mcp`, start Vite's `preview({mode:'test',preview:{host:'127.0.0.1',port:0}})` and use `server.resolvedUrls.local[0]` as origin. Follow the [discovery test](../../apps/mcp/test/server.test.mjs) and [docs check](../../apps/mcp/scripts/check-docs.mjs) with these requests.

1. POST JSON-RPC 2.0 to `/mcp/v2` with JSON content type and `Accept: application/json, text/event-stream`. For `tools/list` with empty params, the only tool was `get_component` and `inputSchema.properties.component.enum` included `icon-list`.
2. Call `tools/call` with `{"name":"get_component","arguments":{"component":"icon-list"}}`. Node strict deep equality passed independently for `result.structuredContent`, `JSON.parse(result.content[0].text)` and the parsed GET of the [canonical download](https://uswds-mcp.com/design-data/components/icon-list.json) path against the parsed source file.
3. Inspect the rendered `main` at [the reference page](https://uswds-mcp.com/components/icon-list) path. Usage and accessibility copy, nested types and required flags, nullable color, rich content, required anatomy and Icon link, slot repetition and minimum, package/version, download and v2 arguments match the declaration. The page repeats the color limitations in the source descriptions without introducing a separate discrepancy.

Both GETs used the baseline build. No material claim remains unresolved for the stock configuration. Custom CSS and deployed revisions were outside this review.

[twig]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-icon-list/src/usa-icon-list.twig
[sass]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-icon-list/src/styles/_usa-icon-list.scss
[examples]: https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-icon-list/src/content
[guide]: https://designsystem.digital.gov/components/icon-list/
[format]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md
[schema]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json
[spectrum]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/list-view.json
