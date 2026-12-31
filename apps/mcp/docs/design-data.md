---
title: USWDS design data schema and Button example
description: Read a USWDS component declaration, download Button JSON and retrieve the same data with get_component on the MCP server.
---

# Component design data

A **declaration** is a JSON file that describes one USWDS component. Use it to find out what a component does, what content it accepts and how it responds to interaction.

[Browse the component catalog](/components) to read a declaration as a reference page, download its JSON or open the official USWDS guidance.

## Read a component page

Start with the question you have about the component.

| Question | Where to look |
| --- | --- |
| How far apart are the time choices? | In [Time picker options](/components/time-picker#options), `step` defaults to 30 minutes and accepts whole numbers starting at 1. |
| Where does the accordion button go? | In [Accordion anatomy](/components/accordion#anatomy), the required `trigger` sits inside `heading`. Indentation shows which part contains another. |
| What can I put in a button? | [Button content slots](/components/button#content-slots) describe the `label` and `icon` content. |
| What makes a button disabled? | [Button states](/components/button#states) show that a property sets `disabled`, while interaction triggers `focus`. |

Option names describe design choices. Follow the **USWDS guidance** link on each page for the corresponding HTML attributes and CSS classes. A missing default means the declaration leaves it unspecified.

In the states table, **Unspecified** means the declaration omits the trigger. Read the description to learn when the state applies. For example, [Step indicator labels](/components/step-indicator#states) depend on viewport width.

### Read the anatomy

**Required** parts appear in every state and configuration. **Optional** parts can be omitted. **Conditional** parts appear only under the states or options in `presentWhen`. For example, the [Tooltip message](/components/tooltip#anatomy) appears only in the `visible` state.

When one component contains another, the part’s `component` field links them. The [Date range picker](/components/date-range-picker#anatomy) uses two Date pickers, one for each end of the range.

### Read options and content slots

Use `options` for configuration and `slots` for content. A slot named `default` holds the primary content. Its `part` identifies the host for ordinary content or the repeated part for a collection.

- [Button group](/components/button-group#content-slots) uses `default` for the actions. Each button goes in an `item`. The group expects at least one action (`min: 1`) and lists `button` as the preferred component in `accepts`.
- [Search](/components/search#options) sets the visually hidden field label through the string option `label`. Use the `submit` slot to supply separate button content.
- [Breadcrumb](/components/breadcrumb#options) uses `collection: "items"` on its `default` slot. Supply the trail once through the `items` option. For example, a link to Home followed by the current page uses `[{"label":"Home","href":"/"},{"label":"Contact","isCurrent":true}]`.

### Supply repeated items

[Icon list](/components/icon-list#options), [Process list](/components/process-list#options) and [Collection](/components/collection#options) also use one `default` slot linked to `items`. Keep each entry’s content together in one object. The following examples each show one entry in the array.

| Component | Example entry |
| --- | --- |
| Icon list | `{"icon":{"name":"check_circle","color":null},"content":"Application received"}` |
| Process list | `{"heading":"Review your application","content":"Check your contact information."}` |
| Collection | `{"heading":"Application deadlines","href":"/deadlines","media":{"date":"2026-12-15"}}` |

An icon with a null color inherits the list color. A process step can have just a heading. USWDS supplies the step number. A collection entry can include an image (`src` and `alt`) or a calendar date. To group details, supply `metadata` as an array of objects such as `{"label":"Topics","items":["Grants","Funding"]}`.

### Represent nested navigation

[Side navigation](/components/side-navigation#options) uses a flat `items` array. Start at level 1 and put each child after its parent. Increase depth by one level at a time, up to level 3. Return to a shallower level to start another branch.

For example, `[{"label":"Benefits","href":"/benefits","isSelected":true},{"label":"Apply","href":"/benefits/apply","level":2,"isSelected":true},{"label":"Contact","href":"/contact"}]` puts Apply under Benefits and returns Contact to level 1. Both Benefits and Apply receive the USWDS `usa-current` class. Render children as nested lists in the HTML.

### Match table cells to columns

[Table](/components/table#options) requires at least one column and one body row. Give each entry in `columns` a unique `key`. Supply the same keys in every object in `rows`. Column order controls the display order. The caption stays in its own slot.

For the sortable example below, supply `States by order of admission` in the `caption` slot. Place `<div class="usa-sr-only usa-table__announcement-region" aria-live="polite"></div>` immediately after the closing `</table>` tag. USWDS uses the caption and this live region to announce the new order.

| Option | Example |
| --- | --- |
| `columns` | `[{"key":"state","label":"State","type":"text","isRowHeader":true},{"key":"order","label":"Order admitted","type":"number","isSortable":true,"sortDirection":"descending"}]` |
| `rows` | `[{"state":"Hawaii","order":{"value":"50th","sortValue":50}},{"state":"Alaska","order":{"value":"49th","sortValue":49}}]` |

Here the state names are row headers. USWDS displays “50th” and sorts by 50. Supply a number (including zero) or a nonempty string for `sortValue`. To sort by the displayed text, supply the text alone.

Use `sortDirection` to describe the current order. Within each initialization root, USWDS 3.14.0 toggles only the first sortable header with `aria-sort` set to `ascending` or `descending`. If two tables initialize together with preset directions, only the first changes. Read each table’s direction after initialization. For a stacked table, omit sorting and use each column’s label as the cell’s `data-label`.

For two header rows, give adjacent columns the same `group` label. For example, two columns under “2017” share a heading with `scope="colgroup"` and `colspan="2"`. An ungrouped heading spans both rows. Use distinct keys such as `gdp2017` and `gdp2018` when a label repeats across groups.

USWDS sorts by the heading’s position within its own row. If State spans both rows and GDP starts the second row, clicking GDP sorts by State. Leave sorting off for misaligned headings or use a single header row.

## Look up a Button

Suppose you’re choosing a style for a secondary action. You can look up the available Button variants without sending any HTML.

Connect a Streamable HTTP client to `https://uswds-mcp.com/mcp` and call `get_component` with the declaration view. To skip MCP, <a href="/design-data/components/button.json" download>download Button JSON</a> or use curl.

::: code-group

```json [MCP arguments]
{ "component": "button", "view": "declaration" }
```

```sh [Download with curl]
curl -fsSO https://uswds-mcp.com/design-data/components/button.json
```

:::

The read-only tool returns the same JSON object as the download under `structuredContent.declaration`.

::: details View the full Button declaration

<<< @/public/design-data/components/button.json

:::

Open [Button’s options](/components/button#options) or look at `options.variant.values` in the JSON. The entry with `"value": "secondary"` confirms that Button supports a secondary treatment. To label it **Save draft**, use the `label` slot. The slot’s `part` points to the matching entry in `anatomy`.

To discover accepted IDs, call `get_component` without arguments. An unknown ID returns a tool error.

For a working HTML example, pass an `exampleId` to [`get_component`](/tools#get-component). The [validation coverage](/coverage) page lists the components you can check with `validate_component`.

## Read the schema

The declarations follow Adobe’s [component format](https://opensource.adobe.com/spectrum-design-data/spec/component-format/). Two URLs in each file serve different purposes.

- **`$schema`** points to the [JSON Schema](https://opensource.adobe.com/spectrum-design-data/schemas/v0/component.schema.json) that defines the allowed fields and their types.
- **`$id`** is the canonical URL for this particular declaration. Fetch it to get the same JSON again.

`specVersion` identifies the design data format. The [catalog](/components) shows which USWDS release the declarations describe.

| Field | How to use it |
| --- | --- |
| `name`, `displayName` | Pass `name` to MCP. Show `displayName` to readers. For example, the ID for Radio buttons is `radio`. |
| `description`, `meta` | Read the summary, find the category and follow `documentationUrl` to USWDS. |
| `documentBlocks` | Read the purpose, usage guidelines and accessibility advice by block type. |
| `implementations` | Identify the official web implementation in `@uswds/uswds`. |
| `options` | Check each option’s type, allowed values and default when specified. |
| `anatomy` | Find the named parts, which are required and which other parts they contain. |
| `slots` | Find where to supply content such as a label or icon. |
| `states` | See what changes during interaction or when a property is set. |
| `accessibility` | Check the declared role, focus behavior and interaction intents. Test the rendered component with a keyboard and assistive technology. |

Fields vary by component. For example, [Data visualizations](/components/data-visualizations) provides guidance only. Its declaration omits `implementations` and `anatomy`. Treat missing fields as unspecified.

## Accordion’s extended file {#accordion-s-extended-file}

The [plain Accordion JSON](/design-data/components/accordion.json) follows the same format as Button. The separate [Accordion contract](/accordion) adds markup rules, test scenarios and Sass settings under `$extensions`. The catalog and the declaration view serve the plain file.

The contract uses the names `root`, `allowMultiple` and `bordered`. Their plain equivalents are `container`, `isMultiselectable` and `isBordered`. The contract requires a panel in the markup even when collapsed. The visual declaration shows the panel only when expanded.

## Maintain the catalog

Edit the source declarations in `packages/design-data/components`. Run `pnpm generate` from the repository root to rebuild the component pages, catalog, downloads and MCP data. The Button example reads the generated JSON directly.

Run `pnpm check:adobe` to validate the declarations against the installed Adobe schemas. Run `pnpm docs:test` to build the site and compare each catalog download with its MCP response.
