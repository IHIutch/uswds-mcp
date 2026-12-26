---
title: USWDS design data schema and Button example
description: Read a USWDS component declaration, download Button JSON and retrieve the same data with get_component on MCP v2.
---

# Component design data

A **declaration** is a JSON file that describes one USWDS component. Use it to find out what a component does, what content it accepts and how it responds to interaction.

[Browse the component catalog](/components) to find a component ID, download its JSON or read the official USWDS guidance.

## Look up a Button

Suppose you’re choosing a style for a secondary action. You can look up the available Button variants without sending any HTML.

Connect a Streamable HTTP client to `https://uswds-mcp.com/mcp/v2` and call its only tool, `get_component`. To skip MCP, <a href="/design-data/components/button.json" download>download Button JSON</a> or use curl.

::: code-group

```json [MCP arguments]
{ "component": "button" }
```

```sh [Download with curl]
curl -fsSO https://uswds-mcp.com/design-data/components/button.json
```

:::

The read-only tool returns the same JSON object as the download in `structuredContent` and a serialized copy in `content[0].text`.

::: details View the full Button declaration

<<< @/public/design-data/components/button.json

:::

Look at `options.variant.values`. The entry with `"value": "secondary"` confirms that Button supports a secondary treatment. To label it **Save draft**, use the `label` slot. The slot’s `part` points to the matching entry in `anatomy`.

To discover accepted IDs, inspect the `component` choices in the tool’s input schema. An unknown ID returns a tool error.

For a working HTML example, use [`get_example` on `/mcp`](/tools#get-example). The [validation coverage](/coverage) page lists the components you can check with `validate_component`.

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
| `states` | See what changes during interaction or when a property is set. Button focus comes from interaction, while disabled is set by a property. |
| `accessibility` | Check the declared role, focus behavior and interaction intents. Test the rendered component with a keyboard and assistive technology. |

Fields vary by component. For example, [Data visualizations](/components#data-visualizations) provides guidance only. Its declaration omits `implementations` and `anatomy`. Treat missing fields as unspecified.

## Accordion’s extended file

The [plain Accordion JSON](/design-data/components/accordion.json) follows the same format as Button. The separate [Accordion contract](/accordion) adds markup rules, test scenarios and Sass settings under `$extensions`. The catalog and `/mcp/v2` serve the plain file.

## Maintain the catalog

Edit the source declarations in `packages/design-data/components`. Run `pnpm generate` from the repository root to rebuild the catalog, downloads and MCP data. The Button example reads the generated JSON directly.

Run `pnpm check:adobe` to validate the declarations against the installed Adobe schemas. Run `pnpm docs:test` to build the site and compare each catalog download with its MCP response.
