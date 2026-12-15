# MCP tools

The first five tools retrieve reference material. Only `validate_component` accepts HTML. The optional `send_feedback` tool writes a report after user approval.

## list_components

```json
{}
```

Returns the version and available component IDs with descriptions. Use the exact ID, such as `text-input` or `radio`.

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

Returns the parts, allowed elements, attributes, relationships, variants and manual steps in `review`. Use this tool to review a template without sending its contents.

## styling_guide

```json
{ "component": "button" }
```

Returns selected Sass settings with defaults, targets and token families. Unsupported settings are listed separately. This tool cannot inspect a custom CSS build.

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

Draft the JSON in chat without calling a tool. Ask for approval and wait for the next user message. Once the user approves that exact draft, call `send_feedback`. Never include `approved` in the arguments.

The client displays the fields in a [confirmation form](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation). Check **Send this exact report** and accept to share it. Cancelling, declining, leaving the box unchecked or changing the report during confirmation sends nothing. Clients without MCP 2026-07-28 form support cannot submit feedback.

For a false positive, use `kind: "broken"` and `topic: "false_positive"`. Submit at most once per task. Never add a prompt, source, URL, error text or identifying details.

| Field | Accepted values |
| --- | --- |
| `kind` | `missing`, `broken`, `confusing`, `idea`, `praise` |
| `topic` | `component`, `example`, `setup`, `guidance`, `styling`, `validation`, `false_positive`, `false_negative`, `tool_input`, `tool_output`, `other` |
| `component` | Optional. Use an ID in the tool schema, including USWDS packages outside current coverage. |
| `toolName` | Optional. One of the six other tools. Omit if no tool applies. |
| `impact` | Optional. `blocked`, `worked_around` or `friction`. |

`accepted: true` means the server accepted the report for background delivery or local logging. It does not guarantee retention or create an issue. If the report is declined, do not retry automatically. See [data handling](/about).

## Reading the evidence

Both `get_component_api` and `validate_component` return two kinds of evidence.

- `version`, `source` and `sources` point to the pinned USWDS release. Append a path such as `sources.template` to `source` to inspect the exact example template.
- `guidance.usage`, `guidance.accessibility` and `guidance.tests` link to current official pages. They can change independently of the pinned release.

Each finding’s `evidence` selects a path in `sources`. Use the finding’s `source` as that pinned relative path and look up its `relatedGuidance` key in the response’s `guidance` object. The link gives context for the review. The rule ID identifies the check implemented by this server.

The server never runs the manual steps. See the [Accordion and Modal reviews](/workflows) for examples.
