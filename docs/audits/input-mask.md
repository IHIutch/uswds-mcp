# Input mask audit

**Mismatch** · [#81](https://github.com/IHIutch/uswds-mcp/issues/81) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58) · [declaration at a80dc55](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/input-mask.json)

The declaration passes Adobe validation and reaches readers unchanged. Its configuration guidance leaves out a prerequisite for the required mask, and its label slot allows an empty label.

## Findings

1. **`options.placeholder.description`, `options.charset.description`, `anatomy[3].required`.** The two strings are described as templates without explaining that a nonempty HTML `placeholder` is essential even with `data-charset`. The mask is marked required unconditionally. An implementer can supply just the character pattern and get no mask and a JavaScript exception. [Initialization](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-input-mask/src/index.js#L15-L39) skips the shell without a placeholder, while [keyup](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-input-mask/src/index.js#L98-L115) still processes the field. Keep the required part for a correctly configured, enhanced field. Amend the descriptions to require a visible template such as `___ ___`, identify optional `data-charset="A#A #A#"` for letter/digit positions, and pair it with a matching HTML `pattern`. Repeat the missing-placeholder check below with and without the attribute.
2. **`slots[0].min` (label).** The required label part and accessibility instructions call for an identifying label. Under [Adobe slot semantics](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md#slot-declaration), absent `min` permits zero fills. The [template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-input-mask/src/usa-input-mask.twig) has no fallback name. A generator following slot cardinality can emit an unnamed textbox. Set the label slot minimum to 1 and require meaningful text in guidance. Render the phone example with an empty `label` and inspect the accessible name, then restore the label. The browser snapshot changed from an unnamed textbox to “US Telephone Number” with the same hint.

## Format and field review

Run `pnpm install --frozen-lockfile`, `pnpm check:adobe` and, with `design-data 0.65.0` on PATH, `pnpm check:cli`. Both checks passed using installed `@adobe/design-data-spec` 10.4.0. All 47 components validated. Strict dataset validation had no errors or warnings. The separate audit reported advisories SPEC-031 (role without WCAG entries), SPEC-035 (`hint` and `mask` outside Spectrum's vocabulary) and SPEC-073 (included among 45 draft anatomies). Neither finding is a schema failure.

- **Identity and implementation.** The [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) and [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) require a URI `$id`, kebab-case `name`, `displayName` and `meta` with category. The download URI, input-mask, Input mask, inputs and optional documentation URI agree. The v0 schema URI and draft spec marker validate. `implementations[0]` identifies the web package and generated `usa-input-mask` wrapper. Authors put `usa-input usa-masked` on the input.
- **Guidance.** The description and three `documentBlocks` match [USWDS guidance and known issues](https://designsystem.digital.gov/components/input-mask/) on predictable patterns, avoiding email masks, visible examples and difficult recovery from silently rejected characters. USWDS also advises delaying validation feedback until interaction and reports a failed accessibility test. The catalog summarizes the risk without claiming conformance.
- **Options.** The object and string descriptors fit open-ended templates. No fixed enumeration or universal default applies. Without a charset the placeholder drives numeric filtering. [Stock data](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-input-mask/src/content) uses numeric input mode for phone, SSN and ZIP, text for alphanumeric. Input mode requests a keyboard. HTML pattern checks validity independently, including ZIP's optional extension. No Sass settings or variant axis is needed.
- **Parts and slots.** Unique free-content slots link to matching label and hint hosts (SPEC-104). The template pairs `for` with input ID and `aria-describedby` with the hint ID. All examples supply hints. Optional hint content is reasonable when instructions are provided elsewhere and the ID reference is adjusted. The required field resolves to [text-input](../../packages/design-data/components/text-input.json) (SPEC-106), specifically its single-line input. The outer composition owns label and hint once. The mask is a generated, aria-hidden sibling, never a content slot. [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-input-mask/src/styles/_usa-input-mask.scss) positions it over the field, ignores pointer hits and hides the filled prefix except in forced colors. The remaining suffix shrinks to empty while the part persists.
- **States and accessibility.** [Spectrum 4.28.1 text-field](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/text-field.json) puts label and help text in options, links a field-label component, conditions placeholder on an empty value and lists hover, focus and keyboard focus. Its textbox, input intent and default focusability match here. USWDS retains a partial mask during entry. Focus and validity belong to the native input, so absent `states` and `presentWhen` need no invented mask toggle. [Stories](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-input-mask/src/usa-input-mask.stories.js) also expose native disabled and aria-disabled. Native disabled removes keyboard focus, ARIA alone does not. These omitted configurations limit coverage, but the format allows a selective API and the page qualifies focus as the default.

## Focused browser checks

Render the linked Twig twice with 3.14.0 phone and alphanumeric JSON, load that package's `dist/css/uswds.min.css` and `dist/js/uswds.min.js`, and serve on loopback (used port 41881). Both labels resolved, masks were aria-hidden and maxlength was 12 and 7 respectively. Initialization moves the template to `data-placeholder`.

In the browser console use the following with each row. This isolates bulk insertion without a key release from the subsequent formatter, following the [upstream event test](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-input-mask/src/test/input-mask-alphanumeric.spec.js).

```js
function probe(id, text) {
  const field = document.getElementById(id)
  field.focus()
  field.select()
  document.execCommand('insertText', false, text)
  const before = field.value
  field.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }))
  return [before, field.value, field.validity.patternMismatch]
}
```

| ID | Insert | Before keyup | After keyup | Pattern mismatch |
| --- | --- | --- | --- | --- |
| tel | `1234567890` | `1234567890` | `123-456-7890` | false |
| tel | `123-456-7890` | unchanged | `123-456-7890` | false |
| tel | `(123) 456-7890` | `(123) 456-78` | `123-456-78` | true |
| tel | `1a23.45` | unchanged | `123-45` | true |
| alphanumeric | `a1b2c3` | unchanged | `a1b 2c3` | false |
| alphanumeric | `A11B2C3` | unchanged | `A1` | true |

[Filtering](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-input-mask/src/index.js#L50-L96) strips nondigits by default. With charset it removes non-word characters, accepts ASCII letters of either case at A, and stops at the first incompatible word character. Numeric markers are `_#dDmMyY9`. Separators are inserted as entry continues. After row one, `new FormData(document.querySelector('#tel').form).get('tel')` retained both hyphens despite the guidance's statement about stripping literals. That discrepancy is upstream. The declaration makes no submission promise.

Remove the phone placeholder before initialization, reload and repeat row one. No shell appeared and keyup threw a TypeError reading length. Bulk insertion demonstrates why paste without keyup can leave raw text and why maxlength can lose digits before formatting. OS clipboard routes and assistive technology announcements were not tested. To verify those separately, compare keyboard and context-menu paste and listen for rejection feedback with a screen reader.

## MCP v2 and reference page

Ran `pnpm docs:build` and the focused equivalents of [discovery](../../apps/mcp/test/server.test.mjs#L22-L50) and [download checks](../../apps/mcp/scripts/check-docs.mjs#L55-L76). From `apps/mcp`, start Vite with `createServer({mode:'test',server:{port:0}})`, await listen and use the resolved loopback origin. POST JSON-RPC 2.0 to `/mcp/v2` with JSON content type and Accept `application/json, text/event-stream`.

- `tools/list` returned only `get_component`. Its `inputSchema.properties.component.enum` included `input-mask`.
- `tools/call` with `{"name":"get_component","arguments":{"component":"input-mask"}}` passed Node strict deep equality against the parsed source separately for `result.structuredContent`, `JSON.parse(result.content[0].text)` and the GET JSON at the [canonical download](https://uswds-mcp.com/design-data/components/input-mask.json) path on that origin.
- Inspected built `docs/.vitepress/dist/components/input-mask.html` for the [reference route](https://uswds-mcp.com/components/input-mask). Usage and warning preserve purpose and caution. Both string descriptions, all four part requirements, Text input link, both slot descriptions, accessibility advice, role, default focus, action, package, version and v2 argument agree. The page repeats the source gaps. Its slot table shows content descriptions without cardinality. No independent delivery discrepancy found.
