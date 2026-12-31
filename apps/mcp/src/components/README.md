# Component specifications

The [markup specifications](../../../../packages/design-data/markup/) use the same TypeScript adapter format for every component. [defineComponent](../../../../packages/design-data/markup/define-component.ts) infers the part names allowed in parents, references, and variants. The MCP joins these specifications with examples and Sass settings from pinned USWDS.

## Reading a part

- Match by `selector` before checking `elements`. An anchor carrying the accordion button class should be identifiable as a trigger with the wrong element.
- `parent` names the owning part. Check required parts per owner. An accordion can repeat headings and content, with one trigger per heading. Nested roots own their own descendants.
- `required` means expected in the supported USWDS pattern. Omitted constraints make no claim. An optional part may be absent, as in the alert without a title.
- `on` limits an attribute to specific HTML elements. For [Button](../../../../packages/design-data/markup/button.ts), check `type` on buttons and `href` on links. An `alternative` names another nonempty attribute that satisfies the requirement.
- `position: 'last'` reserves an attribute for the final matching sibling. A child marked `requiredExceptLast` is required on each earlier parent. Each [Breadcrumb](../../../../packages/design-data/markup/breadcrumb.ts) list is checked independently.
- `value` and `values` constrain a supplied attribute. `type: 'presence'` means even a literal "false" counts as present. `references` names a target part and its ID. Resolve IDs across the document, then check that the target belongs to the correct instance.
- `external` describes related elements outside a root. [Text Input](../../../../packages/design-data/markup/text-input.ts) uses `labelledBy` on the ID to find an explicit label by its `for` value. Its `alternativeLabel` also accepts a linked `.usa-sr-only` label for `type="search"`, as in the [USWDS Search template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-search/src/usa-search.twig#L8-L12). Unrelated labels on the page are ignored.
- `idrefs` checks every whitespace-separated ID against the document. A `requiredTarget` adds a class-dependent part requirement, such as an error message. Missing targets in fragments are unknown.
- `group` checks options in their nearest fieldset for a caption, shared attribute and exclusive initial state. [Radio](../../../../packages/design-data/markup/radio.ts) assumes one question per fieldset. Cross-fieldset name collisions remain a manual check.
- `withinRoot` limits a shared part class to its component. The upstream radio tile reuses the checkbox description class. A modifier's `sharedWith` names another selector that also uses that modifier, such as a textarea.
- Variants describe a class or attribute on a named part. The checkbox tile belongs to the input. Bordered and multiselectable accordions can coexist. The inventory covers the supported examples and is not an exhaustive class allowlist.
- Use descriptions to explain conventions, such as choosing a heading level that fits the page. Put manual checks in `review`. For example, check that accordion panel visibility matches `aria-expanded` after the JavaScript runs.

## Evidence and validation

The [generator](../../scripts/generate.mjs) renders Twig templates and reads selected Sass defaults from the pinned release. The component specs define the requirements and review steps. Resolve each path in `sources` against the returned `source` URL. When updating USWDS, verify each requirement against the new templates, JavaScript, or CSS.

The [validator](../validate.ts) uses the component name and path into the API response as a stable rule ID. For example, `accordion.parts.trigger.attributes.aria-controls.references` points to `content.id`. The pinned template shows the relationship and [toggle.js](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/js/utils/toggle.js) shows the ID lookup.

| Input | Expected interpretation |
| --- | --- |
| Two instances with distinct prefixes and matching targets | Valid even if both use h3 headings |
| Two panels with the same ID on a complete page | Ambiguous target. Report both locations and update each ID and matching control together. |
| A trigger alone with a target outside the supplied fragment | Insufficient context. Request the surrounding rendered markup. |

Selected fields from a finding for a control pointing to a missing panel on a complete page

```json
{
  "rule": "accordion.parts.trigger.attributes.aria-controls.references",
  "part": "trigger",
  "attribute": "aria-controls",
  "severity": "error",
  "source": "packages/uswds-core/src/js/utils/toggle.js",
  "fix": "Set aria-controls to the unique ID of the panel following this heading, without #."
}
```

The validator matches class selectors and attribute presence selectors such as `[data-open-modal]`. A required part with no direct parent either belongs to its nearest root via `withinRoot` or references the root ID from outside. Each [Modal](../../../../packages/design-data/markup/modal.ts) needs its own opener and dismissal control. A missing external opener in a fragment leaves the result unknown.

`classes` requires companion classes on the same element. A root with `composedBy` directly inside the named host uses the host specification. For example, [Banner](../../../../packages/design-data/markup/banner.ts) owns its embedded accordion and uses a header in place of a standalone accordion heading. Its IDs still participate in document-wide checks.

The validator checks direct parent relationships in the parsed DOM. Declare `multiple: false` for a single child per parent. Undeclared modifiers are outside the checks. See [validation scope and privacy](../../docs/tools.md#validate_component).

`pairedAfterParent` requires a one-to-one match. In an accordion, the next element after each heading must be its panel. The validator skips comments and whitespace. For a mismatched trigger, the finding includes the expected panel's location when available. A panel without a trigger yields an unknown result in a fragment. A modal can have multiple openers.

`evidence` names a key in the pinned `sources` map. Attribute and variant rules can select a behavior script or a dedicated example template. Pairing comes from the rendered structure in the component template. The MCP adds the corresponding relative `source` to the finding. `impact` describes the potential user consequence without echoing input.

For Button, `button.parts.root.attributes.href.required` applies to anchors. Its `links` evidence key identifies the standalone link template, while native button type checks use the default template. Treat existence in a template as evidence of a supported pattern. It does not establish that every alternative is inaccessible. When changing the pinned version, verify each selected source contains the relevant markup or behavior. If evidence is missing, remove the automated requirement or keep it as a manual review item until verified.

## Accordion design data

Edit the declaration and shared checks in [USWDS Design Data](../../../../packages/design-data/). The [Accordion adapter](../../../../packages/design-data/markup/accordion.ts) defines the validator rules through the same TypeScript API as every other component. The extended contract reads those rules for its build-time validation, browser checks, and reference output. The plain `uswds-design-data/accordion.json` declaration served by MCP v2 omits the implementation contract. Run `pnpm generate` from the repository root to refresh both the conformance reference and the MCP output.

The declaration targets Adobe’s [draft component schema](https://opensource.adobe.com/spectrum-design-data/schemas/v0/component.schema.json). The independent `com.uswds-mcp` extension holds implementation rules, interaction cases, and evidence. Treat `documentBlocks` as summaries of the current guidance links. Check markup and behavior against the pinned release.

From `apps/mcp`, run `pnpm generate` to render the Twig examples, extract Sass defaults, resolve the [token relationships](../../../../packages/design-data/relationships/accordion.json) through the workspace package, and write the standalone declaration to `docs/public/design-data/accordion.json`. The [reference page](../../docs/accordion.md) includes generated tables from the same data. Regenerate after editing the declaration. Keep the generated MCP files out of Git.

Run `pnpm check` offline to verify references and exercise the activation cases in Chrome. Run `pnpm check:accordion-schema` to validate the generated Accordion declaration against the installed Adobe component schema. Adobe’s schema permits vendor extensions without validating their contents.
