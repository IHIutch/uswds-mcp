# Combo box audit

**Disposition — Mismatch.** The label part is required, but its content slot permits zero fills. An implementer following the slot contract can produce an unnamed input. The schema and delivery checks passed.

Reviewed [combo-box.json at a80dc55](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/combo-box.json) for [#69](https://github.com/IHIutch/uswds-mcp/issues/69) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58). Scope is USWDS 3.14.0 and MCP v2.

## Confirmed finding

`slots[0]` names `label` and points to `anatomy[0]`, whose `required` is true. Under Adobe’s [slot rules](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#slots), omitting `slots[0].min` makes the content optional. The part’s presence does not require a fill. This is valid syntax but conflicts with `documentBlocks[2]` and [USWDS label guidance](https://designsystem.digital.gov/components/combo-box/#accessibility).

Using the fixture below, empty the label and reload. Enhancement succeeds with an empty associated label and no other naming source. Remove the label entirely and reload. [Initialization](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L165-L211) throws a missing-label-or-for error. A generator needs visible label content even when it always emits the element. **Smallest correction** — set `slots[0].min` to `1` and retain the visible-label instruction. Verify that zero fills no longer satisfy the slot and one meaningful label names the enhanced input. A count alone cannot reject blank text.

## Format and delivery

Run at the pinned commit with the frozen lockfile and [design-data 0.65.0](https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0) on PATH.

- `pnpm check:adobe` passed all 47 components, including states and anatomy, against installed `@adobe/design-data-spec` 10.4.0. `pnpm check:cli` passed strict dataset validation and the separate audit had no errors.
- Advisories only — SPEC-031 missing WCAG entries, SPEC-035 unregistered terms `toggle`, `clear`, `list`, `option`, `message`, and SPEC-073 inclusion among 45 draft anatomies. These do not establish accessibility failures.
- The [component format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) requires the canonical URI, kebab-case name, display name and categorized metadata. All match, including `inputs` and the official documentation URI. `implementations[0]` supplies web, `usa-combo-box` and the publishing package `@uswds/uswds`. Options are descriptors, anatomy, slots and states are named arrays, and slot hosts and contained parts resolve. All [presence conditions](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md#presentwhen) reference declared states, combine them with AND and occur only on optional parts.
- `pnpm docs:test` passed all 47 canonical downloads and v2 responses. Separately, use the [v2 discovery block](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/apps/mcp/test/server.test.mjs#L26-L45) alone with test-mode Vite on loopback (41669 here). On `/mcp/v2`, `listTools()` included `combo-box` in `get_component.inputSchema.properties.component.enum`. Calling with `{"component":"combo-box"}` gave deep equality across `structuredContent`, parsed `content[0].text`, source and the built [canonical download](https://uswds-mcp.com/design-data/components/combo-box.json).
- Inspected the built [reference page](https://uswds-mcp.com/components/combo-box) at `apps/mcp/docs/.vitepress/dist/components/combo-box.html`. It preserves all three guidance blocks, three string options, seven parts with correct conjunctions, both slot descriptions, six states, role, focus, action lists, package and v2 example. It labels absent triggers “Unspecified”. Slot names match their hosts. The Anatomy list nests `option` and `message` under `list`. The slot table gives no minimum or maximum number of fills. The JSON comparison used baseline artifacts, independent of current deployment.

## Field evidence

[Spectrum 4.28.1 Combo box](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/combo-box.json) models label, items, value, disabled and menu behavior as options, references components including field-label and in-field-button, and conditions its focus indicator on keyboard focus. It has no slots. USWDS authors supply native text and options. Its internal buttons and generated rows need no embedded component or slot `accepts` references. Spectrum’s size, validation, hover combinations and WCAG mappings are not USWDS requirements.

| Fields | USWDS evidence and assessment |
| --- | --- |
| `description`, `documentBlocks` | [Guidance](https://designsystem.digital.gov/components/combo-box/) supports finding a known choice among more than 15, considering Select given assistive technology concerns, labeling and separate submission. The threshold is advice, not a minimum count. |
| `options.defaultValue`, `placeholder` | [Enhancement](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L171-L281) reads wrapper strings. A matching nonempty value initializes the select and displays its option text. Otherwise the enhanced field starts empty. Placeholder is optional and supplies no value. |
| `options.filter`, `states.has-results`, `no-results` | [Matching and rendering](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L336-L549) use a case-insensitive whole-text pattern with escaped query substitution, default `.*{{query}}.*`. Prefix matches precede other matches. Empty-valued prompts are excluded. Pristine selection or an empty query shows all valued options. Result states describe derived output during interaction. |
| `anatomy`, `slots.option`, `expanded`, `collapsed` | [Twig](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/usa-combo-box.twig) supplies the label and named select. Field and toggle describe the enhanced widget. The list is visible on expansion. Its children are repeated option text or a generated empty message, gated by expansion and the corresponding result state. A hidden list can retain DOM children. The option slot describes text per row, with no array option to bind as a collection. |
| `has-selection`, `anatomy.clear`, `disabled` | [Selection and reset](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L577-L675) and [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/styles/_usa-combo-box.scss#L33-L123) tie clear visibility to pristine display, not the stored value alone. Disabled is author-driven. [Native and ARIA disabling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L118-L139) mark controls differently. The declaration promises marking only. |
| `accessibility` | [Generated markup](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L208-L261) and [handlers](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L682-L877) support default focusability, combobox input, selection, expansion, navigation, activation and collapse. The input inherits the label target ID, controls and owns a labeled listbox, and uses list autocomplete. Options expose selected state separately from focus. Space activates a focused option. |

**Coverage gaps.** The format allows a partial API. `states.has-results` mentions disabled filtering without exposing the switch. Document [`data-disable-filtering="true"`](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js#L95-L96) (off by default), the filter template and the native fallback so consumers can reproduce these modes. The contract also omits the distinction between native disabled and focusable ARIA-disabled, the live status and exact commit versus restore keys. These omissions limit implementation detail without contradicting the stated behaviors. Screen reader output and cross-browser support were not certified.

## Focused browser reproduction

Serve this fixture with `dist` from the pinned package on a private loopback port (41670 here). Observations used Chromium 152, input and keydown events, DOM focus, computed style and native values.

```html
<link rel="stylesheet" href="dist/css/uswds.min.css">
<form>
  <label class="usa-label" for="a">Fruit</label>
  <div class="usa-combo-box">
    <select class="usa-select" id="a" name="a">
      <option value="">Choose</option>
      <option value="pi">Pineapple</option>
      <option value="ap">Apple</option>
      <option value="pe">Pear</option>
    </select>
  </div>
</form>
<script src="dist/js/uswds.min.js"></script>
```

1. Omit the script. The labeled four-option select remains available without a generated input. Restore the script. The select keeps its name but becomes visually hidden, `aria-hidden` and outside the tab order.
2. Enter `ap`. Apple precedes Pineapple. Down, Down, Up move DOM focus and `aria-activedescendant` through Apple, Pineapple, Apple. Enter stores `ap`, displays Apple, closes the popup and returns focus to the input.
3. Replace the text with `zzz`. Clear disappears while the select retains `ap`. The expanded list shows “No results found” without an option and the separate status says “No results.” Escape restores Apple and clear, collapses and clears the active descendant. Typing Pear and focusing outside restores Apple too. Typing `pear` and pressing Enter commits Pear. Clear empties both values.
4. With wrapper `data-filter="{{query}}.*"`, `ap` yields only Apple. Separately set `data-disable-filtering="true"`. Even `zzz` keeps all three choices in source order. Query `pe` highlights Pear.
5. Set wrapper `data-default-value="ap"` and try select `disabled` and `aria-disabled="true"` separately. Both show Apple. Clear has the hidden attribute yet computes to `display: block` with nonzero width under stock pristine CSS. The native-disabled input is disabled, while the ARIA-marked input can receive focus. Do not infer visual absence from the hidden attribute alone.
