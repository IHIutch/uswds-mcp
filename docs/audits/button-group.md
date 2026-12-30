# Button group audit

**Mismatch** · [#64](https://github.com/IHIutch/uswds-mcp/issues/64) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58) · [declaration at a80dc55][source] · MCP v2 only

The JSON arrives intact. A consumer following the slot contract loses the per-action wrappers, and the group advertises keyboard activation that belongs to its children.

## Findings and smallest corrections

1. **Repeated actions** — `slots[0].part = "item"`, `anatomy[1].contains` and `anatomy[2].component`. Under [Adobe’s part link][slots], an ordinary slot places all fills inside its host. Supply two buttons. This describes one item hosting both fills and also declares a required embedded button, leaving a renderer to infer repetition or duplicate the action. [USWDS Twig][twig] gives Back and Continue separate list items. Segmented edge styles depend on those siblings. Use one plural host for the sequence, describe one USWDS item wrapper per fill there, and remove the separately required button part. Keep the ordinary button slot. Adobe explicitly distinguishes groups of components from array-backed collections. [Spectrum 4.28.1][spectrum] demonstrates this host and fill distinction in its anatomy review.
2. **Keyboard ownership** — `accessibility.keyboardIntents = ["activate"]`. [Adobe defines keyboard intents for the focused component][a11y]. A client could offer activation on the list itself. The stock list never receives Tab focus and has no activation handler. Omit this group keyboard intent, mark the group nonfocusable and describe activation on the controls. The broader `intents: ["trigger"]` can summarize the actions, as in Spectrum. Reproduce with the focus sequence below.

## Field review

- **Identity and guidance.** [Adobe’s required fields][format] are present. The canonical URI, kebab-case name, display name, actions category, documentation URL, schema and draft version agree with the entry. The description and three `documentBlocks` reflect [USWDS guidance][guide] on related choices, sequential navigation, separating destructive actions, segmentation, relationship semantics and labeled commands. A list is the example markup. A named group is an alternative. A fixed group role would obscure the list case.
- **Implementation and option.** `implementations[0]` identifies the web class in @uswds/uswds 3.14.0. The camel-case boolean `options.isSegmented` correctly defaults to false. [Stories][stories] and [Twig][twig] switch on the segmented modifier. [Sass][sass] joins adjacent edges and keeps a single row, while the default stacks below mobile-lg. Orientation is responsive. Spectrum’s size, orientation, overflow and disabled options do not establish USWDS group inputs.
- **Anatomy and minimum.** The required group → item → button chain describes a simple command example. Both `contains` links resolve. The unique default slot names a declared host. Both references resolve to the distinct, nondeprecated [button][button] (SPEC-104/106). The issue is semantic. As in Spectrum, `min: 1` excludes empty content and absent `max` allows multiple fills. This is an authoring minimum. USWDS shows two and three controls and enforces no count. Its caution above three segments is guidance. Absent `acceptsOnly` makes button a preference. Document the default Back anchor and [nested groups][nested] as alternatives to clarify the one-action description. Self-reference in `accepts` would violate SPEC-104.
- **States and conditions.** No group states or conditional parts are needed. Segmentation changes layout. Disabled attributes, hover, focus and active styling belong to children. The segmented example uses filled versus outline styling for current versus other views. Guidance could mention communicating current state and keeping sizes consistent. The package supplies no group selection logic or Spectrum-style arrow navigation.

## Verification at the pin

- After `pnpm install --frozen-lockfile`, `pnpm check:adobe` passed all 47 declarations with @adobe/design-data-spec 10.4.0. With [design-data 0.65.0][cli] on PATH, `pnpm check:cli` passed strict validation and reported no audit errors. Advisories only for this entry were SPEC-035 (`group` outside the anatomy vocabulary), SPEC-073 (draft anatomy) and SPEC-123 (no role, behavior contract or exemption).
- `pnpm docs:test` passed all 47 downloads and v2 responses. For a focused repeat, use the [preview harness][test] on port 0. POST JSON-RPC `tools/list` to `/mcp/v2` and inspect `get_component.inputSchema.properties.component.enum` (47 IDs including `button-group`). Call `tools/call` with `{"name":"get_component","arguments":{"component":"button-group"}}`. Direct deep comparisons of `result.structuredContent`, parsed `result.content[0].text` and GET `/design-data/components/button-group.json` against [source][source] all passed.
- Inspected the built `/components/button-group` main content. All three guidance blocks, boolean/default, required parts and Button link, item host, preferred button, minimum one, both intents, package, v2 argument and download agree. The Anatomy list nests `item` under `group` and `button` under `item`. Both ambiguities remain.
- In headless Chrome, render [Twig][twig] twice in order with `segmented` false then true, empty modifiers, enabled controls and stock 3.14.0 CSS and JS. At 375 px, three Tabs reached Back → Continue → Map. ArrowRight stayed on Map. Space clicked Map, then Tab and Enter clicked Hybrid. Both lists had `tabIndex = -1`. Computed flex directions were column/row at 375 px and row/row at 768 px. No material behavior remains unresolved.

[source]: https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/button-group.json
[button]: https://github.com/IHIutch/uswds-mcp/blob/a80dc55/packages/design-data/components/button.json
[test]: https://github.com/IHIutch/uswds-mcp/blob/a80dc55/apps/mcp/scripts/check-docs.mjs#L43-L74
[format]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md
[slots]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#the-part-link
[a11y]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/accessibility.schema.json
[spectrum]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/button-group.json
[cli]: https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0
[guide]: https://designsystem.digital.gov/components/button-group/
[twig]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button-group/src/usa-button-group.twig
[stories]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button-group/src/usa-button-group.stories.js
[sass]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button-group/src/styles/_usa-button-group.scss
[nested]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-button-group/src/test/test-patterns/test-usa-button-group--nested.twig
