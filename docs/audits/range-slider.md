# Range slider audit · #92

**Disposition — Justified difference.** At [a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/range-slider.json), the declared fields describe the enabled, single-value USWDS control. The browser owns the numeric interaction and USWDS adds a readout. Spectrum's editable field and multiple handles would describe a different control. I found no required-rule failure, contradictory claim or delivery discrepancy under [#58](https://github.com/IHIutch/uswds-mcp/issues/58). The declaration leaves some supported behavior implicit.

## Format and checks

From the pinned checkout, run `pnpm install --frozen-lockfile`, `pnpm check:adobe` and, with Adobe's `design-data` 0.65.0 on PATH, `pnpm check:cli`. Both checks passed. The installed `@adobe/design-data-spec` 10.4.0 [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) matched the pinned files byte for byte. All 47 components validated. Strict dataset validation had no errors or warnings.

The separate CLI audit flagged **SPEC-031** (role without WCAG entries) and included this entry in **SPEC-073** (draft anatomy). Both are advisories. Neither establishes an accessibility failure.

- Required `$id` is the canonical URI, `name` is unique and kebab-case, `displayName` is “Range slider” and `meta.category` is `inputs`. The optional documentation URI points to the component. The v0 schema URI, draft spec version and description fit the declaration. No unknown top-level keys.
- `implementations[0]` supplies platform, component name and package. Web `usa-range` matches the class in the [3.14.0 template][twig] shipped in `@uswds/uswds`. The five option descriptors use camelCase keys and primitive types. No boolean naming or enumerated variant rules apply. Defaults are optional.
- Anatomy and slots are arrays. The sole slot name is unique and matches its declared host (SPEC-104). No collection, restricted fills, demo, embedded component (SPEC-106) or state references need resolution. No required part has a presence condition. See [Adobe anatomy](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md).

## Field evidence and coverage gaps

| Field | Evidence and interpretation |
| --- | --- |
| `description`, `documentBlocks[0..2]` | Purpose, guideline and accessibility advice match [USWDS guidance](https://designsystem.digital.gov/components/range-slider/). Use relative position for approximate choices, use a text input for precision, label the quantity, describe the limits and units, and test arrows. The page also recommends coarse steps and localizing the connecting word. Those details are absent from the summary. |
| `options.min`, `max`, `step` | Numeric bounds and increment map directly to [input attributes][twig]. [Story arguments][story] are 0, 100 and 10. The template sets initial `value="20"`. With attributes omitted, the browser instead gave 0–100, step 1 and midpoint 50. No declared defaults or initial-value option, so consumers cannot derive a starting number from this JSON. Numeric step describes the story control, leaving positive-step constraints and HTML's `any` outside the model. |
| `options.textUnit`, `textPreposition` | Optional strings map to `data-text-unit` and `data-text-preposition`. [updateCallout][js] constructs `aria-valuetext` from value, optional unit, preposition (fallback `of`) and maximum (fallback 100). The declaration omits the attribute mapping, fallbacks and JS dependency. The visible number has neither unit nor preposition. |
| `anatomy[label]`, `slots[0].part` | Required label names the input via matching `for` and `id`. Free content belongs to the label. No minimum fill count is enforced, so consumers still need to supply a meaningful name. The [template][twig] also associates hint text through `aria-describedby`. That description is separate from the name and omitted here. |
| `anatomy[track,thumb,value]` | [Sass][css] styles native track and thumb pseudo-elements. Both are intrinsic. The [initializer][js] wraps the input and adds an adjacent `span.usa-range__value[aria-hidden=true]` containing the numeric value. Optional across unenhanced and enhanced markup, always created on normal initialization. The description captures enhancement. No caller toggle or declared state controls it, so there is no corresponding `presentWhen`. The wrapper is layout only. |
| `states` (absent), `accessibility` | Native slider, choose, increment/decrement and Tab focus agree with the enabled control. Adobe defines [focusable](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/accessibility.md#focusable) by default. [Sass][css] styles thumb focus and both disabled variants. Neither [disabled story][story] is modeled. Consumers cannot infer interaction blocking from styling. The range module listens for change and supplies no keyboard guard. |

[Spectrum Slider 4.28.1](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/slider.json) uses the same role, intents and focus default. It explicitly models `minValue`, `maxValue`, `step` (0, 100, 1), `value`, `isDisabled` and a string label. It references `field-label` and conditionally swaps the value for a `number-field`. It declares hover, down and keyboard-focus states and conditions its focus indicator on keyboard focus. USWDS uses a plain label, one native thumb and CSS focus styling. No nested field, editable readout or second thumb appears in the pinned markup or initialization.

## Focused browser reproduction

Load the installed 3.14.0 `dist/css/uswds.min.css` and place `dist/js/uswds.min.js` after this body. Use left-to-right layout. These are the observed Chromium preview results.

```html
<label for="a">Default</label><input id="a" type="range" class="usa-range">
<label for="b">Heat</label><input id="b" type="range" class="usa-range"
  min="0" max="100" step="10" value="20" data-text-unit="degrees"
  data-text-preposition="de" aria-describedby="hint">
<span id="hint">Move the slider</span>
<label for="c">Disabled</label><input id="c" type="range" class="usa-range" disabled>
<label for="d">Aria</label><input id="d" type="range" class="usa-range" aria-disabled="true">
```

1. Inspect the accessibility tree for named sliders and hidden readouts. Tab to Default. Right took 50 to 51, Home to 0 and End to 100. Initial `aria-valuetext` was `50 of 100`.
2. Tab to Heat. Right, Left, Up, Down produced 30, 20, 30, 20. At 30 the span read `30` and the attribute read `30 degrees de 100`.
3. Tab skipped Disabled and reached Aria. Both appeared disabled in the tree. Right still moved Aria from 50 to 51. Do not infer native disabling from ARIA alone.
4. Set Heat's DOM value to 40 and dispatch a bubbling `input` event. Both readouts still represented 20. Dispatch bubbling `change` and both reflected 40. The attribute check does not establish exact speech in any screen reader.

## MCP v2 and generated reference

Ran `pnpm generate` and `pnpm docs:build`. Inspected the rendered main content of `apps/mcp/docs/.vitepress/dist/components/range-slider.html`. Usage preserved purpose and precision guidance. Options showed all five types and meanings without invented defaults. Anatomy distinguished three required parts and the optional enhanced value. Content slots listed label. Accessibility preserved guidance, role, default focus and both kinds of intent. Design data showed 3.14.0, class, package and the correct v2 call. The page links to guidance and the canonical download.

Direct equivalent of the [discovery test](../../apps/mcp/test/server.test.mjs) and [download check](../../apps/mcp/scripts/check-docs.mjs), limited to v2. From `apps/mcp` after building, run the following with `node --input-type=module` on stdin. The sole advertised tool was `get_component`, with `range-slider` among 47 IDs. All three deep comparisons passed against source. This checks the baseline build at the canonical URL path, independent of later production deployments.

```js
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import source from '../../packages/design-data/components/range-slider.json' with { type: 'json' }

const server = await createServer({ mode: 'test', server: { port: 0 } })
await server.listen()
try {
  const base = server.resolvedUrls.local[0]
  async function rpc(method, params) {
    const response = await fetch(new URL('/mcp/v2', base), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    return (await response.json()).result
  }
  const { tools } = await rpc('tools/list', {})
  assert.deepEqual(tools.map(t => t.name), ['get_component'])
  assert(tools[0].inputSchema.properties.component.enum.includes('range-slider'))
  const result = await rpc('tools/call', {
    name: 'get_component', arguments: { component: 'range-slider' },
  })
  const download = await fetch(new URL(new URL(source.$id).pathname, base))
  assert.deepEqual(await download.json(), source)
  assert.deepEqual(result.structuredContent, source)
  assert.deepEqual(JSON.parse(result.content[0].text), source)
} finally {
  await server.close()
}
```

[twig]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-range/src/usa-range.twig
[story]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-range/src/usa-range.stories.js
[js]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-range/src/index.js
[css]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-range/src/styles/_usa-range.scss
