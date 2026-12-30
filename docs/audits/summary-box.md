# Summary box audit

**Disposition — Justified difference.** The [declaration at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc][source] models the stock USWDS heading and summary as free content. Spectrum models its illustrated message with string options and a constrained action slot. USWDS supplies a labelled region with ordinary prose, lists and links. There is no notification behavior to model. No required-rule failure, misleading claim, delivery discrepancy or material unknown remained under [#98](https://github.com/IHIutch/uswds-mcp/issues/98) and [#58](https://github.com/IHIutch/uswds-mcp/issues/58).

## Format and diagnostics

At the pinned revision, run `pnpm install --frozen-lockfile`, then `pnpm check:adobe` and `pnpm check:cli` with [design-data 0.65.0](https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0) on PATH. Both passed. The installed `@adobe/design-data-spec` 10.4.0 [schema][schema] and [component format][format] matched the linked Adobe revision byte for byte. All 47 component documents passed schema validation. Strict dataset validation returned no errors or warnings, and the separate audit had no errors.

- Required identity fields resolve to the canonical URI `$id` [download][json], kebab-case `name` (`summary-box`), `displayName` (Summary box) and allowed `meta.category` (`containers`). The optional `meta.documentationUrl` points to [USWDS guidance][guide]. `$schema` identifies the component schema and `specVersion` is `1.0.0-draft`. A UUID is optional.
- `implementations[0]` supplies the required platform, component name and package reference. The [3.14.0 Twig][twig] uses `usa-summary-box` as the root class in the web package `@uswds/uswds`. No module import is needed.
- **Advisories only.** SPEC-073 includes this entry among 45 with draft anatomy (no reviewed `anatomyReview`). SPEC-123 reports no `accessibility.role`, behavior contract or exemption. The format makes structured accessibility optional. A consumer looking only for a machine-readable role will miss the region described in prose. The stock markup supports `region` if encoded later.

## Content and behavior

- `description` and `documentBlocks[0..1]` cover the purpose and guideline. [USWDS][guide] recommends three to five key details or a short checklist, distinguishes a table of contents from contextual links and directs new announcements to alerts. The catalog's recommendation to use in-page navigation conveys that distinction, though the guide specifically suggests jump links or side navigation. The five-bullet recommendation is editorial guidance, not a count of slot fills.
- `anatomy[0].contains` names both declared children. The three required parts map to the root, `__heading` and `__text` in [Twig][twig]. The intermediate `__body` groups them without separate content or behavior. Adobe containment describes nesting. [Spectrum 4.28.1 illustrated-message][spectrum] likewise omits layout wrappers and requires container, title and description parts.
- `slots[0].part` and `slots[1].part` resolve to `heading` and `content`. Both arrays have named entries and the slot names are unique and match their parts (SPEC-104). Absent `accepts` permits free content. The example puts four `li` elements and six `__link` anchors inside one `ul.usa-list` in `__text`. Neither a list nor a link is a fixed embedded component. No `anatomy[].component` reference (SPEC-106), collection option or exclusive fill type is needed.
- **Composition limit.** Under [Adobe slots][slots], omitted `min` and `max` mean optional, unbounded caller fills. Anatomy `required` describes part presence. A generator cannot infer a nonempty title or summary from slot bounds alone. Preserve a meaningful heading and summary in the stock pattern. The [story][story] renders fixed example content and defines no caller cardinality API. There is no evidence of a required number of injected components.
- Spectrum uses `options.title` and `options.description`, an illustration, size and orientation, plus a `button-group` component part accepting only zero to two buttons. The [USWDS story][story] has one presentation. The [Sass][sass] sets theme colors, typography, border and spacing. No analogous instance options, defaults, variants, conditional visibility or box-level `states` are demonstrated. Fragment-link hover and visited styles belong to the anchors. The package has no Summary box interaction script.
- `documentBlocks[2]` recommends plain language, a heading reference and meaningful links, consistent with [guidance][guide], [heading and link checks][tests] and [Twig][twig]. The heading level follows page structure. The example's `h3` is not a fixed API value. A static `role="region"` with `aria-labelledby` provides context. Neither a live region, alert, status, focus transfer nor a state announcement follows from the emergency subject matter.

## Focused browser check

Serve the [Twig][twig] as HTML with `{{ placeholder_link }}` replaced by `#more`, load 3.14.0 `dist/css/uswds.min.css` and omit scripts. On isolated port 53998 the browser tree showed a region, level-three “Key information” heading, four list items and six links. The root had `tabIndex === -1`. No element matched `[aria-live], [role=alert], [role=status]`.

In the console, select the region and resolve its label with `document.getElementById(region.getAttribute('aria-labelledby'))`. It identified the heading. Remove that heading and repeat. The target became null while `getComputedStyle(document.querySelector('.usa-summary-box__text')).paddingTop` changed from 0px to 4px. The [`:only-child` rule][sass] accommodates the layout but supplies no alternate name. This does not establish a supported heading toggle for the labelled example.

## MCP v2 and generated reference

`pnpm docs:test` passed for all 47 canonical downloads and v2 structured responses. For the additional direct check, use the built local preview on an ephemeral port as in [check-docs.mjs][docs] and the assertions from the [v2 discovery test][server]. The checks below used the baseline build, independent of the live deployment.

1. POST JSON-RPC 2.0 requests with an ID to `/mcp/v2` using JSON content type and `Accept: application/json, text/event-stream`. For `tools/list`, the sole tool was `get_component` and `inputSchema.properties.component.enum` included `summary-box`.
2. Send `tools/call` with `{"name":"get_component","arguments":{"component":"summary-box"}}`. Node strict deep equality passed separately for `result.structuredContent`, `JSON.parse(result.content[0].text)` and the parsed GET of `/design-data/components/summary-box.json` against the parsed [source][source].
3. Inspect the built [reference][page] at `/components/summary-box`. Its title, ID, description, guidance and JSON links, both Usage paragraphs, all three Required parts and descriptions, both slot descriptions and accessibility text matched. The Design data section identified USWDS 3.14.0, the class and package, endpoint and correct call argument. The slot table leaves implicit the same-name part links and default bounds. Required badges appear on anatomy only.

[source]: https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/summary-box.json
[format]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md
[slots]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#slots
[schema]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json
[spectrum]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/illustrated-message.json
[twig]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-summary-box/src/usa-summary-box.twig
[story]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-summary-box/src/usa-summary-box.stories.js
[sass]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-summary-box/src/styles/_usa-summary-box.scss
[guide]: https://designsystem.digital.gov/components/summary-box/
[tests]: https://designsystem.digital.gov/components/summary-box/accessibility-tests/
[json]: https://uswds-mcp.com/design-data/components/summary-box.json
[page]: https://uswds-mcp.com/components/summary-box
[docs]: https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/apps/mcp/scripts/check-docs.mjs#L43-L76
[server]: https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/apps/mcp/test/server.test.mjs#L31-L44
