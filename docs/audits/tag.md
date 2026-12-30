# Tag audit

**Justified difference** · [#100](https://github.com/IHIutch/uswds-mcp/issues/100) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58)

The [declaration at a80dc55](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/tag.json) describes a static label with two sizes. A consumer can supply the displayed word and choose the larger style. Neither choice creates a control. No confirmed mismatch or unresolved material claim.

## Format and diagnostics

At `a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc`, run `pnpm install --frozen-lockfile`, `pnpm check:adobe` and, with `design-data` 0.65.0 on PATH, `pnpm check:cli` (installed schemas, no override).

- **Passed** against @adobe/design-data-spec 10.4.0 for all 47 declarations including Tag. CLI strict dataset validation had zero errors or warnings. The separate audit had zero errors.
- **Advisories** for Tag were SPEC-073 (draft anatomy among 45 entries) and SPEC-123 (no accessibility role, behavior contract or exemption). Review status is optional. The stock span has no widget role to supply. Neither warning establishes a missing interaction.
- The [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) require a URI `$id`, unique kebab-case `name` (`tag`), `displayName` (Tag) and `meta.category` (status). All are present with allowed top-level fields, the v0 schema URI, draft 1.0.0 spec version and a valid `meta.documentationUrl`. The short-label description and status grouping fit this use. `implementations[0]` supplies the required platform, component name and package through web, `usa-tag` and `@uswds/uswds`. This identifies a CSS class in the distribution.

## Field evidence

Compare [Spectrum Tag 4.28.1](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/tag.json) with [USWDS 3.14.0 Tag](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-tag/src).

| Field | Assessment |
| --- | --- |
| `anatomy[0]`, `slots[0]` | The [Twig template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-tag/src/usa-tag.twig) draws one span containing `title`, falling back to “New”. The required `label` part owns the text in both sizes. The neighboring item is external. The unique slot name and `part` both equal `label`, resolving SPEC-104. No `accepts` means free content. Omitted bounds leave fills optional and uncapped, without promising a repeating UI. Required anatomy can exist without a caller fill. |
| Label modeling | Spectrum uses a string `options.label` and required label part. Adobe’s [slot example](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#slot-naming) also shows free content hosted by a label. Text is drawn by the part, never an accepted component ID. Naming the slot for its host is permitted. A primary `default` slot is recommended. No duplicate string option, collection, child component or SPEC-106 reference is needed. |
| `options.isBig` | Valid camelCase boolean with the required `is` prefix. [Info](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-tag/src/content/usa-tag.json) omits the modifier (default false). [Big](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-tag/src/content/usa-tag~big.json) adds `usa-tag--big`. [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-tag/src/styles/_usa-tag.scss) changes UI 2xs to the theme body size. Uppercase is shared. `:only-of-type` adjusts margin from sibling context. Neither is a caller state. [Collection’s new styling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-collection/src/styles/_usa-collection.scss#L55-L74) requires its metadata class. Spectrum’s s/m/l with default m would invent a third size. |
| `states`, `presentWhen`, `accessibility` | No conditional parts, visibility transitions or Tag JS behavior. The [stories](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-tag/src/usa-tag.stories.js) render the same template. Spectrum models navigation, avatar, icon, clear button, selection, hover, down, keyboard focus and focusable listitem semantics with dismiss/activate intents. None follows from a USWDS span. These optional fields and embedded references are appropriately absent. |
| `documentBlocks[0..2]` | Purpose covers categorization and new material. Brief adjacent text and avoiding button-like presentation reflect [USWDS guidance](https://designsystem.digital.gov/components/tag/#guidance). Filtering and unread counts are possible uses. A count can be text and filtering needs application behavior. Guidance warns against mixing static and interactive patterns. The accessibility block correctly puts meaning in text and live announcement of dynamically added material on the author. The template sets no live region. |

## Focused browser check

Load stock 3.14.0 `dist/css/uswds.min.css` and `dist/js/uswds.min.js` with this body in a standards-mode document.

```html
<button>Before</button><span class="usa-tag">Info</span><span class="usa-tag usa-tag--big">Big</span><button>After</button>
```

In Chrome 159 via Playwright, focus Before and press Tab once. Focus reached After. Both spans retained `tabIndex === -1` and the accessibility snapshot showed text between two buttons. Computed font sizes were 14.88px and 16.96px respectively. The relative increase matters because the theme controls size. This checks stock rendering only. Application live announcements were outside the fixture.

## Delivery at the pinned revision

Run `pnpm build`, then from `apps/mcp` start Vite’s `preview({mode:'test', preview:{host:'127.0.0.1',port:43100,strictPort:true}})` in Node. Use its local origin for the following checks and close the server afterward. These direct checks isolate v2 and the built assets from changes to production.

1. POST JSON-RPC 2.0 with an ID, JSON content type and Accept `application/json, text/event-stream` to `/mcp/v2`. For `tools/list` with empty params, `get_component.inputSchema.properties.component.enum` included `tag` among 47 IDs.
2. Send `tools/call` with params `{"name":"get_component","arguments":{"component":"tag"}}`. Node `assert.deepStrictEqual` passed separately for `result.structuredContent`, `JSON.parse(result.content[0].text)` and parsed GET [canonical download](https://uswds-mcp.com/design-data/components/tag.json) using the local `$id` pathname, each against parsed `packages/design-data/components/tag.json`. Both POSTs and the GET returned 200.
3. GET [the reference page](https://uswds-mcp.com/components/tag) at local `/components/tag` returned 200. Inspected the built main content and links. Title, ID, description, guidance URL, both JSON links, purpose, placement and button warning, boolean type and false default, required label, same-named content slot, live-region advice, 3.14.0 class/package and v2 arguments agree. The page summarizes the owner through matching names and leaves category and schema metadata in JSON. It implies no selection or dismissal.
