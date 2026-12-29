# Memorable date audit

**Mismatch** · [#86](https://github.com/IHIutch/uswds-mcp/issues/86) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58) · [declaration at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/memorable-date.json)

## The month is required, but its control can vary

`anatomy[1]` binds the always-present month to `component: "select"` and says it offers months by name. The page renders “month Required Offers months by name. See Select.” The [catalog test](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components.test.mjs#L395-L397) also fixes this mapping. Consumers inferring allowed markup from the part will exclude a supported text month.

The [3.14.0 Twig example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-memorable-date/src/usa-memorable-date.twig) always renders a select with an empty prompt and January through December valued 1–12. The [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-memorable-date/src/styles/_usa-memorable-date.scss) explicitly supports both month inputs and selects, assigning them different widths. This is an author choice in markup. The [stories](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-memorable-date/src/usa-memorable-date.stories.js) expose no month switch. Neither a viewport change nor a runtime state swaps controls.

Smallest correction proposed for follow-up — keep the month part required, omit its unconditional component reference and describe the recommended named-month select and supported text alternative. Adjust the fixed mapping assertion to check both meanings. Keep the select recommendation in `documentBlocks[1]`. Verify with the two month fixtures below, then check that the page and both v2 response forms distinguish the recommendation from the requirement.

## Field evidence

- **Identity and implementation.** The [pinned Adobe format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) requires a URI `$id`, kebab-case `name`, `displayName` and `meta` with a category. The canonical download, identifier, title, `inputs` and documentation URI check out. The v0 schema URL and draft spec version follow the pinned examples. `implementations[0]` supplies platform, component name and package as required. The web class in @uswds/uswds identifies the inner flex wrapper. The surrounding fieldset owns the legend and group semantics.
- **Guidance.** The description and purpose cover three familiar date fields. [Date picker guidance](https://designsystem.digital.gov/components/date-picker/) supports birthdays, lookup and choosing by weekday. [Memorable date guidance](https://designsystem.digital.gov/components/memorable-date/) favors a select first, text for day and year, explicit labels and manual focus movement. These are recommendations. The versioned template and browser checks establish implementation behavior.
- **Parts and content.** All four named parts are present in the example. Adobe's `required` describes part presence, not HTML validation. `slots[0].part` resolves to `legend` (SPEC-104), the author-supplied group name. A legend belongs directly inside the fieldset, outside the three-control wrapper. The flat list leaves containment implicit. Month, day and year reference existing non-deprecated, non-self declarations (SPEC-106). [Select](../../packages/design-data/components/select.json) and [Text input](../../packages/design-data/components/text-input.json) each model their label and field. Day and Year are single-line textboxes with numeric input mode and digit patterns, maximum lengths 2 and 4, and minimum length 4 on Year. These constraints do not validate a calendar date.
- **Grouping and hints.** `documentBlocks[2]` correctly calls for a legend and individual labels. `accessibility.intents` captures selection and typing for the stock example. It does not specify a group role or the hint relationships. As the [upstream tests](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-memorable-date/src/test/memorable-date.spec.js) show, each label targets its control, each control describes itself via a separate visually hidden hint, and the visible group hint is hidden from assistive technology. Recording the fieldset owner and hint links would help authors reconstruct this structure.
- **Options, states and conditions.** No options, states or visibility predicates are declared. All fields stay present. Focus belongs to each native control. The story argument `disabled_state` applies attributes to all three controls, with neither attribute by default. The missing disabled examples limit discoverability. A single interaction-blocking state would misdescribe the ARIA case below. The format does not require enumerating every story argument, hint or DOM wrapper.
- **Spectrum 4.28.1.** [Date field](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/date-field.json) nests a repeated segment under a field, links its collection slot to `segments`, and conditions focus indication on keyboard focus. USWDS has three independently labeled native controls in fixed order, so separate parts and a plain legend slot fit. [Form item](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/form-item.json) illustrates label and help ownership but is archived and deprecated. It should not be embedded here.

## Reproduction and results

1. At the revision above run `pnpm install --frozen-lockfile`, `pnpm check:adobe`, `pnpm check:cli` (design-data 0.65.0 on PATH) and `pnpm docs:build`. All passed. Installed @adobe/design-data-spec 10.4.0 validated 47 components. No required failure. CLI advisories for this entry were SPEC-035 (legend and year outside the registry), SPEC-073 (draft anatomy) and SPEC-123 (no role, behavior contract or exemption).
2. From `apps/mcp` run the following direct equivalent of the [v2 discovery check](../../apps/mcp/test/server.test.mjs#L26-L44). The enum included `memorable-date` among 47 IDs. The source, built [canonical download](https://uswds-mcp.com/design-data/components/memorable-date.json), structured result and parsed text matched deeply.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const component = 'memorable-date'
const file = 'design-data/components/' + component + '.json'
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const source = read('../../packages/' + file)
assert.deepEqual(read('docs/.vitepress/dist/' + file), source)
const server = await createServer({ mode: 'test', server: { port: 19886, strictPort: true } })
const client = new Client({ name: 'audit', version: '1' })
try {
  await server.listen()
  await client.connect(new StreamableHTTPClientTransport(new URL('/mcp/v2', server.resolvedUrls.local[0])))
  const tool = (await client.listTools()).tools.find(t => t.name === 'get_component')
  assert(tool.inputSchema.properties.component.enum.includes(component))
  const result = await client.callTool({ name: tool.name, arguments: { component } })
  assert.deepEqual(result.structuredContent, source)
  assert.deepEqual(JSON.parse(result.content[0].text), source)
} finally {
  await client.close()
  await server.close()
}
JS
```

3. Open `docs/.vitepress/dist/components/memorable-date.html` from that directory. Chrome showed the description, both usage blocks, all four required parts with the three child links, legend slot, accessibility guidance, select/input actions, package and class, JSON links and v2 argument. The page preserves the source including the month limitation. No separate delivery discrepancy.
4. In Chrome 159 with Playwright, render the linked Twig using `Twig.twig({data: source}).render({disabled_state: 'none'})` in a blank page. Add the installed 3.14.0 `dist/css/uswds.min.css` and `dist/js/uswds.min.js`. Inspect the fieldset with `ariaSnapshot()`. “Date of Birth” grouped Month (combobox), Day and Year (textboxes). Tab twice, type 29, Tab, then Shift+Tab. Focus stayed on Day after typing, moved to Year, then returned to Day. Repeat with `disabled` (Tab skipped all three) and `aria-disabled` (reported disabled but still tabbable and Day accepted 29).
5. For the Sass alternative, remove `usa-form-group--select`, replace only the select with `<input id="memorable-date-month" class="usa-input" inputmode="numeric" maxlength="2">` and update both month instructions for typing. Month became a labeled textbox. At default scale, control `offsetWidth` values changed from 240/48/72 to 48/48/72 px, with the same focus sequence. This modified fixture verifies styling and roles only. It is not a second shipped template. No material question remains open within scope.
