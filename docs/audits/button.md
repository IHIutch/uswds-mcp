# Button audit · MCP v2

**Mismatch** under [#58](https://github.com/IHIutch/uswds-mcp/issues/58) for [#63](https://github.com/IHIutch/uswds-mcp/issues/63). The [declaration at a80dc55](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/button.json) cannot express a demonstrated visual combination. Schema and delivery checks passed.

## Confirmed mismatch

`options.variant.values` puts `unstyled` and `outline` in one single-choice string. Yet the [outline inverse example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/content/usa-button~outline-inverse.json) and [Button template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/usa-button.twig#L27-L44) append `usa-button--unstyled` to the outline and inverse classes. [Sass explicitly handles all three](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/styles/_usa-button.scss#L128-L172). A generator choosing unstyled alone loses the light foreground on dark backgrounds. Choosing outline and inverse retains a border and padding.

Move `unstyled` to an independent `isUnstyled` boolean defaulting to false. Keep `isInverse` tied to outline. Verify that outline with both flags produces all three classes. In Chrome with 3.14.0 stock CSS, compare computed styles on `<button class="usa-button">Save</button>` after adding the modifiers below.

| Modifiers | Text RGB | Padding | Inset stroke |
| --- | --- | --- | --- |
| unstyled | 0, 94, 162 | 0 | none |
| outline inverse | 223, 225, 226 | 12px 20px | 2px |
| outline inverse unstyled | 223, 225, 226 | 0 | none |

## Format and field review

Ran `pnpm install --frozen-lockfile`, `pnpm check:adobe` (installed spec 10.4.0, all 47 components including states and anatomy passed) and `pnpm check:cli` with [design-data 0.65.0](https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0). Strict dataset validation was clean. The separate audit had no errors. Button advisories were SPEC-031 (no WCAG entries), SPEC-035 (unregistered term `surface`) and aggregate SPEC-073 (draft anatomy).

Against Adobe’s [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json), [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) and [Spectrum Button 4.28.1](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/button.json):

- **Identity and implementation.** Required URI `$id`, unique kebab-case `name`, `displayName` and `meta.category` (actions) are present. Documentation URI, schema and draft version fit the format. The web row supplies platform, component name and package. `usa-button` identifies the [USWDS package and class](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-button) in `@uswds/uswds`. Spectrum’s framework imports, UUID and lifecycle are unnecessary here.
- **Guidance and accessibility.** Description, purpose, verb-first labels and ordinary navigation advice agree with [USWDS guidance](https://designsystem.digital.gov/components/button/). Native action buttons with explicit type support role button, trigger, activation by Enter/Space and [default Tab focus](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/accessibility.md#focusable), as in Spectrum. Scope these claims to the recommended native action. The separate [styled anchor demo](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/usa-button--links/usa-button--links.twig) retains link semantics and Enter navigation. [USWDS JS](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/index.js) adds Space click without changing role.
- **Options.** [Default fixture](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/content/usa-button.json) uses no modifier for primary. An explicit string default is optional. [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/styles/_usa-button.scss#L69-L238) supports secondary, both accents, base, outline and unstyled, subject to the composition finding above. CamelCase boolean flags `isBig` and `isInverse` correctly default off. Big changes size. Inverse needs outline, documented in prose only. A Spectrum-style constraint could encode that dependency. Spectrum’s size scale and pending UI have no equivalent here.
- **Anatomy and slots.** Required surface owns optional label and icon. Both unique slots target their matching declared parts (SPEC-104). Spectrum uses `default` for label, a recommendation. The icon part references a distinct, declared [Icon](https://github.com/IHIutch/uswds-mcp/blob/a80dc55/packages/design-data/components/icon.json) (SPEC-106). The template’s hidden SVG cannot supply a name. Provide action text or an accessible name on the icon-only button as directed. Neither slot enforces this. No pending replacement, conditional visibility or collection is needed. Focus styling uses the surface itself.
- **States.** [Selectors](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button/src/styles/_usa-button.scss#L36-L60) support interaction hover, active and focus. Focus includes programmatic focus too. Demo classes simulate those states. Disabled is a persistent author input like Spectrum’s prop state. A matching option is optional. “The action is unavailable” describes intent. Guidance omits the important distinction between native suppression and ARIA styling. Explicitly warn authors to guard activation for ARIA-disabled controls.

## Reproduction and delivery

In Chrome load the installed 3.14.0 `dist/css/uswds.min.css` and `dist/js/uswds.min.js`. Use the following controls in order. Log clicks and prevent navigation in a document click listener. Tab through and press Enter then Space on each stop.

```html
<button class="usa-button" disabled>Native</button>
<button class="usa-button" aria-disabled="true">ARIA</button>
<a class="usa-button" href="#test" aria-disabled="true">Link</a>
<button class="usa-button" aria-label="Add"><svg class="usa-icon" aria-hidden="true"></svg></button>
```

Chrome skipped Native. ARIA, Link and Add each emitted two clicks. The accessibility snapshot exposed the first three as disabled, Link as a link and Add as a named button. Treating ARIA alone as an activation guard would allow unintended actions.

After `pnpm build`, ran the equivalent of the [discovery assertions](https://github.com/IHIutch/uswds-mcp/blob/a80dc55/apps/mcp/test/server.test.mjs#L31-L44) and [download check](https://github.com/IHIutch/uswds-mcp/blob/a80dc55/apps/mcp/scripts/check-docs.mjs#L60-L80) directly against the built Worker. From `apps/mcp`, use Vite `preview({mode:'test',preview:{host:'127.0.0.1',port:0}})` and its local URL.

1. POST JSON-RPC to `/mcp/v2` with JSON content type and Accept `application/json, text/event-stream`. In `tools/list`, read-only `get_component` included `button` in `inputSchema.properties.component.enum`.
2. Send `tools/call` with `{"name":"get_component","arguments":{"component":"button"}}`. Node deep strict equality passed separately for `result.structuredContent`, parsed `result.content[0].text` and GET [canonical JSON path](https://uswds-mcp.com/design-data/components/button.json) parsed on that build against the source file.
3. Inspected built [Button page](https://uswds-mcp.com/components/button) HTML. Usage and accessibility preserve all three blocks. Values, defaults, requiredness, Icon link, slot descriptions, state triggers, default focus, intents, package and v2 argument match. Containment and same-name slot bindings are implicit. The page repeats the variant limitation faithfully.
