---
title: Tool reference and example arguments
description: Find the arguments and responses for USWDS MCP tools that retrieve component examples, look up Sass settings, validate HTML and submit feedback.
---

# MCP tools

The tools on this page use `/mcp`. For component declarations, use [`get_component` on `/mcp/v2`](/design-data#look-up-a-button).

The first five tools retrieve reference material. Only `validate_component` accepts HTML. The optional `send_feedback` tool records a structured report in one call.

All tools accept an optional `llm_model` ID. Read-only tools also accept a short `context` for analytics, such as `Review accordion accessibility`. [See what gets recorded and how to opt out](/about).

## list_components

```json
{}
```

Returns the version, available component IDs with descriptions, and a `feedbackHint`. If a component you need is missing, you can [report the gap once](/workflows#report-a-missing-capability). Use the exact ID, such as `text-input` or `radio`.

## list_examples

```json
{ "component": "modal" }
```

Returns example IDs and a short description of each variation. Choose an ID before retrieving markup.

## get_example

```json
{ "component": "modal", "exampleId": "forced-action" }
```

Returns rendered HTML, setup instructions and source paths. This modal example requires an explicit choice to dismiss.

## get_component_api

```json
{ "component": "accordion" }
```

Returns the component's markup requirements and variants. The `review` field lists the manual checks. For the [accordion](/accordion), `options` describes the choices, `variants` maps them to HTML, and `activation` lists expected changes in open panels. Use this tool to review a template without sending its contents.

## styling_guide

```json
{ "component": "button" }
```

Returns selected Sass settings with defaults, targets, and token families. For the [Accordion settings](/accordion#sass-settings), `tokenPath` traces each token-backed default to its source and `resolvedValue` gives the stock color, width or font family. Icon position uses a logical option. Check `unsupported` for settings that the server does not document. This tool cannot inspect a custom CSS build.

## validate_component

```json
{
  "component": "button",
  "scope": "document",
  "html": "<button class='usa-button'>Save</button>"
}
```

The hosted tool receives the supplied HTML. Use shareable markup only. For private code, [review the template using only a component ID](/workflows#review-a-private-template).

This example triggers `button.parts.root.attributes.type.required`. Add `type="button"` for a non-submitting action or `type="submit"` to submit a form.

The result includes the instance count, findings with locations, potential impact and fixes, and `manualChecks` with steps and expected outcomes. The default scope is `fragment`. See [how to interpret results](/about#validation).

## send_feedback

```json
{
  "kind": "missing",
  "topic": "component",
  "component": "date-picker",
  "impact": "blocked"
}
```

Use this tool when a capability is missing, a result is wrong or instructions are unclear. A report can describe a gap even when there was no tool to call. Ordinary validation findings are expected behavior.

A valid call records one report immediately. Your client may ask for confirmation. Skip this tool when the user asks to wait or decline reporting. Continue any requested read-only checks.

For a false positive, use `kind: "broken"` and `topic: "false_positive"`. Submit at most once per task. Never add a prompt, source, URL, error text or identifying details.

| Field | Accepted values |
| --- | --- |
| `kind` | `missing`, `broken`, `confusing`, `idea`, `praise` |
| `topic` | `component`, `example`, `setup`, `guidance`, `styling`, `validation`, `false_positive`, `false_negative`, `tool_input`, `tool_output`, `other` |
| `component` | Optional. Use an ID in the tool schema, including USWDS packages outside current coverage. |
| `toolName` | Optional. One of the six other tools. Omit if no tool applies. |
| `impact` | Optional. `blocked`, `worked_around` or `friction`. |

`accepted: true` means the server accepted the report for background delivery or local logging. It does not guarantee retention or create an issue. Do not retry automatically. See [data handling](/about).

## Reading the evidence

Both `get_component_api` and `validate_component` return two kinds of evidence.

- `version`, `source` and `sources` point to the pinned USWDS release. Append a path such as `sources.template` to `source` to inspect the exact example template.
- `guidance.usage`, `guidance.accessibility` and `guidance.tests` link to current official pages. They can change independently of the pinned release.

Each finding's `evidence` names the key in `sources`, and its `source` gives the corresponding relative path. Look up `relatedGuidance` in the response's `guidance` object for the official guidance link. The rule ID names the server check that produced the finding.

Run the manual checks yourself. See the [accordion and modal reviews](/workflows) for examples.
