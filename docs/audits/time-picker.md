# Time picker audit

**Mismatch** · [#102](https://github.com/IHIutch/uswds-mcp/issues/102) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58). Reviewed the [declaration at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/time-picker.json). Two anatomy claims need correction. MCP v2 delivers the declaration unchanged.

## Findings

1. **`anatomy[picker].contains` records layout nesting.** Adobe's [Nesting rule](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md#nesting) requires a visible boundary or framing style. The declaration puts field, clear, toggle and list inside picker. With the fixture below, open the list and inspect computed styles and bounding rectangles. The relative picker has transparent background, zero border and zero padding. Its 40 px height matches the input, which paints its own 1 px border. The absolute list starts at the picker's bottom edge. A renderer following these edges could frame the popup with the input or clip it. Remove the picker's `contains` array, retaining its component reference and the valid `list.contains: ["option"]` enclosure. See the [picker width rule](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-time-picker/src/styles/_usa-time-picker.scss) and [combo box styles](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/styles/_usa-combo-box.scss).
2. **`anatomy[option].presentWhen.states` assumes every expanded list has choices.** Set `data-min-time="10:00" data-max-time="09:00"` on the wrapper and press ArrowDown. Both strings meet the declared formats. The generation loop runs zero times. The input reports `aria-expanded="true"`, the visible list says “No results found” and the count of `[role=option]` is zero. A consumer applying Adobe's [all-of presence rule](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md#presentwhen) would draw a selectable time. Keep `list` conditional on expansion, add a derived `has-results` state for a nonempty schedule and require both states for `option`. Explain that bounds do not wrap overnight. The [local combo box](https://github.com/IHIutch/uswds-mcp/blob/a80dc55/packages/design-data/components/combo-box.json) already distinguishes results from an empty message.

## Format and comparisons

At the pinned checkout run `pnpm install --frozen-lockfile`, `pnpm generate`, `pnpm check:adobe` and `pnpm check:cli` with design-data 0.65.0 on PATH. Installed @adobe/design-data-spec 10.4.0 passed all 47 component checks. Strict dataset validation passed without warnings or errors. The component audit had no errors. Advisory only for this entry were SPEC-031 (role without WCAG entries), SPEC-035 (described terms hint, clear, toggle, list and option outside the registry) and SPEC-073 (draft anatomy).

The [pinned component format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) requires a URI `$id`, unique kebab-case name, display name and categorized metadata. These pass, including the canonical download path, inputs category and guidance URI. The web implementation identifies the actual `usa-time-picker` class and @uswds/uswds package. Option keys are camelCase. Both text slots link to declared, same-named parts. Condition references resolve and no conditional part is required. The embedded `combo-box` resolves to a distinct, current entry (SPEC-106).

Spectrum 4.28.1 [time-field](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/time-field.json) uses ISO bounds and a repeating segment slot. [Combo-box](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/combo-box.json) models supplied items, embedded parts, conditional content, a combobox role and navigation intents. USWDS generates choices from a schedule, so neither caller-supplied items nor editable segments warrant a slot. Label and optional hint belong outside the enhanced picker. Spectrum's explicit required and disabled options would improve discoverability here. USWDS accepts these native attributes but the declaration covers schedule options and describes disability as a property-driven state. Adobe does not require an exhaustive attribute inventory.

## USWDS 3.14.0 evidence and reproduction

Use the [Twig example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-time-picker/src/usa-time-picker.twig) and [stories](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-time-picker/src/usa-time-picker.stories.js). In Chrome 159 via Playwright, load this markup with the installed package's `dist/css/uswds.min.css` and then `dist/js/uswds.min.js`. Reload after each attribute change. Inspect the replacement input, select and list after enhancement.

```html
<div class="usa-form-group">
  <label class="usa-label" for="t0">Time</label>
  <div class="usa-hint" id="h0">Hint</div>
  <div class="usa-time-picker">
    <input class="usa-input" type="text" name="t0" id="t0" aria-describedby="h0" value="9:00am">
  </div>
</div>
```

- [Time picker transformation](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-time-picker/src/index.js) parses `options.minTime` and `maxTime` from wrapper data attributes as 24-hour hours and minutes. Effective defaults are 00:00 and 23:59. The inclusive loop starts at the minimum. With `data-min-time="09:00" data-max-time="10:00" data-step="20"` the select had four choices through 10:00. The integer `step` default 30 and minimum 1 agree with flooring and clamping numeric steps. Both omitted bounds and a lone `data-max-time="00:00"` produced 48 choices from 00:00 through 23:30 because zero falls through to the maximum fallback.
- `options.defaultValue` corresponds to the initial input value. Exact display text `9:00am` selected `09:00`. Initial `09:00` left both controls empty. The generated select carries the submitted value. Its hidden presentation and the live status region are correctly excluded from visual anatomy.
- [Combo box enhancement and handlers](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-combo-box/src/index.js) require a matching label and create the field, Clear, toggle and listbox. Replace the default with `10:3` by typing. All 48 options remained, 10:30am was highlighted, focus stayed in the input and the select retained 09:00. Clear disappeared as the pristine class was removed. Escape restored the default and Clear. ArrowDown twice then Enter selected 9:30am, closed the list and returned focus to the field. Clicking Clear emptied both values and refocused the field. This supports `has-selection` as displayed confirmation, independent of the stored value, and the expanded/collapsed visibility descriptions. The toggle controls the same list. Missing triggers on collapsed and has-selection are permissible.
- `accessibility` accurately describes the enabled replacement input's combobox role, focusability, input and selection actions, expansion, option navigation, activation and dismissal. Native `disabled` disabled the field. With `aria-disabled="true"` it remained keyboard reachable and ArrowDown opened the list. Both variants marked controls unavailable and set Clear's hidden flag, yet pristine CSS still gave Clear a visible box with a default selection. The declaration says “marked unavailable”, which does not guarantee event suppression.
- The [official guidance](https://designsystem.digital.gov/components/time-picker/) supports scheduled intervals, plain text for historical times, labeling and review before submission. The guideline's first-match wording describes highlighting, despite the Twig hint suggesting filtering. **Implementation caveat** for `documentBlocks[type=accessibility]` — the original `aria-describedby` was absent from the enhanced field because neither transformation forwards it. The label still targets the replacement ID. The block recommends associating instructions, without promising automatic preservation. Verify or restore that relationship after enhancement. These checks do not establish screen reader behavior or WCAG conformance.

## Delivery

Ran `pnpm docs:build` and inspected the generated `apps/mcp/docs/.vitepress/dist/components/time-picker.html` main content in Chrome. Usage and accessibility guidance, all four types and descriptions, step bounds/default, midnight exception, required/optional/conditional parts, Combo box link, both slots, state descriptions and triggers (including two “Unspecified”), role, focus, intents, package and v2 argument agree with the source. The Anatomy list groups `field`, `clear`, `toggle` and `list` under `picker`, with `option` nested under `list`. The `label` and `hint` parts sit alongside `picker` and host the slots of the same names.

For an isolated equivalent of the [discovery test](https://github.com/IHIutch/uswds-mcp/blob/a80dc55/apps/mcp/test/server.test.mjs#L22-L49), run from `apps/mcp` after building docs. The read-only enum included time-picker and all three deep comparisons passed against the source, including the built file at the canonical URL path.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const source = read('../../packages/design-data/components/time-picker.json')
const server = await createServer({ mode: 'test', server: { port: 18102, strictPort: true } })
const client = new Client({ name: 'audit', version: '1' })
try {
  await server.listen()
  await client.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:18102/mcp/v2')))
  const { tools: [tool] } = await client.listTools()
  assert.equal(tool.name, 'get_component')
  assert.ok(tool.annotations.readOnlyHint)
  assert.ok(tool.inputSchema.properties.component.enum.includes('time-picker'))
  const result = await client.callTool({ name: tool.name, arguments: { component: 'time-picker' } })
  assert.deepEqual(result.structuredContent, source)
  assert.deepEqual(JSON.parse(result.content[0].text), source)
  assert.deepEqual(read('docs/.vitepress/dist' + new URL(source.$id).pathname), source)
} finally {
  await client.close()
  await server.close()
}
JS
```
