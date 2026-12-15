# MCP tools

All six tools use the same pinned USWDS release. Call the first five with IDs or empty arguments. Only the last one accepts markup.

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

Returns the parts, allowed elements, attributes, relationships, variants and manual checks. Use this tool to review a template without sending its contents.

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

The result includes the instance count, findings with locations and fixes, and manual checks. The default scope is `fragment`. See [how to interpret results](/about#validation).
