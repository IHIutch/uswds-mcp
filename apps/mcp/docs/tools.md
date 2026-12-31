---
title: Tool reference and example arguments
description: Find the arguments and responses for USWDS MCP tools that retrieve component examples, look up Sass settings, validate HTML and submit feedback.
---

# MCP tools

All three tools use `/mcp`. When analytics is enabled, PostHog's SDK advertises optional `llm_model` and `context` fields. [See what gets recorded and how to opt out](/about).

## get_component

```json
{ "component": "accordion", "exampleId": "bordered", "view": "settings" }
```

Call with `{}` to list the catalog and the IDs supported by `validate_component`. Pass a component ID by itself for a short overview, example IDs and HTML validation coverage. Use the exact ID, such as `text-input` or `radio`.

- **`exampleId`** returns that example's official HTML, setup steps and source paths.
- **`view: "declaration"`** adds the [full design declaration](/design-data#look-up-a-button).
- **`view: "requirements"`** adds markup requirements, variants, and manual review checks. Use it to review private templates locally.
- **`view: "settings"`** adds Sass defaults, affected parts, and token families. In [Accordion settings](/accordion#sass-settings), `tokenPath` traces defaults and `resolvedValue` gives stock values. The `unsupported` list names settings missing from the lookup.

You can combine one example and one detail view in the same call. Components with only design guidance still return an overview and declaration. Check `canValidate` before submitting HTML.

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
| `toolName` | Optional. Use `get_component` or `validate_component`. Omit if no tool applies. |
| `impact` | Optional. `blocked`, `worked_around` or `friction`. |

`accepted: true` means the server accepted the report for background delivery or local logging. It does not guarantee retention or create an issue. Do not retry automatically. See [data handling](/about).

## Reading the evidence

`get_component` with the requirements view and `validate_component` return two kinds of evidence.

- `version`, `source` and `sources` point to the pinned USWDS release. Append a path such as `sources.template` to `source` to inspect the exact example template.
- `guidance.usage`, `guidance.accessibility` and `guidance.tests` link to current official pages. They can change independently of the pinned release.

Each finding's `evidence` names the key in `sources`, and its `source` gives the corresponding relative path. Look up `relatedGuidance` in the response's `guidance` object for the official guidance link. The rule ID names the server check that produced the finding.

Run the manual checks yourself. See the [accordion and modal reviews](/workflows) for examples.
