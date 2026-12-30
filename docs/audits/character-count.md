# Character count audit

**Disposition — Mismatch.** The [declaration at a80dc55][source] assigns changing feedback to the part that holds the initial limit. USWDS 3.14.0 keeps that text intact and generates two separate status elements. MCP v2 and the reference page reproduce the declaration faithfully. Review scope follows [#66](https://github.com/IHIutch/uswds-mcp/issues/66) and [#58](https://github.com/IHIutch/uswds-mcp/issues/58).

## Finding and reproduction

`anatomy[2].description` says the required `message` reports remaining or excess characters. Yet `slots[1].part` attaches the initial limit to that same part. In the [template][twig] the field references the original message and optional hint by ID. [Enhancement][js] visually hides the message, removes any legacy `aria-live` and appends a visible, `aria-hidden="true"` status and a separate screen-reader live region to the wrapper. A consumer updating the described message directly could lose the stable limit or duplicate announcements.

**Smallest correction.** Keep the slot and describe its host as the static limit, visible without JavaScript. In `documentBlocks[2].content`, distinguish the two generated statuses and explain the polite, assertive and recovery updates below. Neither status takes caller content.

Reproduce with the first enabled input in [the stock example][twig], using the installed package’s `dist/css/uswds.min.css` and `dist/js/uswds.min.js`. In Chrome, typing 26 ASCII characters before loading the script retained 25. Clear the field, load the script, then enter the following lengths in sequence, firing `input`. Inspect the three wrapper children after the form group. These were the observed DOM results, without testing spoken output.

| Length and pause | Visible `__status` | `__sr-status` | Field validity |
| --- | --- | --- | --- |
| Empty, 200 ms | 25 characters allowed | Same, polite | Valid |
| 25, 1.35 s | 0 characters left | Same, polite | Valid |
| 26, 1.35 s | 1 character over limit | Assertive, “Character limit exceeded. 1 character over limit” | “The content is too long.” |
| 24, 200 ms | 1 character left | Same, polite | Valid |

Throughout, `__message` retained the original 25-character instruction without `aria-live`. [Input handling][js] updates visible text immediately, debounces ordinary and excess live updates by 1,200 ms and uses 100 ms for recovery and clearing its own validation error. The [invalid style][sass] adds bold error color to the visible status.

## Field review

- **Identity and guidance.** The canonical URI, unique kebab-case name, display name and `meta` (feedback category and documentation URI) meet the [required format][format]. The schema URI and draft version validate. The description, purpose and guideline fit [USWDS guidance][guide] on meaningful limits and fallback text. The accessibility block correctly links the field to the count and hint, but omits the live behavior above. The web implementation identifies the stock `usa-character-count` wrapper in `@uswds/uswds`.
- **Limit and state.** `options.maxLength` is a camelCase integer with no enum or default. The template’s 25 and 50 are examples. Specify a positive limit for a working count. [JavaScript][js] moves `maxlength` to wrapper `data-maxlength`, skips updates for zero or a missing limit, and compares UTF-16 code units (`value.length`) with the parsed limit. This is an acceptance limit after enhancement. Users can keep typing. `states[0]` correctly describes strict excess, derived on input, with no caller switch. An optional trigger is absent. Crossing the threshold changes classes and validity, not part presence, so no state-based `presentWhen` is needed.
- **Composition.** The [markup][twig] pairs one label by `for`/ID with one `__field` inside the wrapper. The non-self [text-input reference][input] covers input and textarea. Use its field once, sharing the label. Disabled variants belong to the control. The label is required for this authored pattern even though the script tolerates a missing label or form group. Wrapper and message are runtime requirements. Both slot names match declared parts (SPEC-104), and the field reference resolves (SPEC-106). Omitted slot bounds permit zero or multiple fills in Adobe’s model, so the slots alone cannot enforce one label and one fallback instruction. The optional hint appears only in guidance.
- **Spectrum 4.28.1.** [Text field][field] also uses integer `maxLength`, but opts into an entered count with `hasCharacterCount` and owns the textbox role. USWDS opts in by wrapping the control and reports space left or excess. Copying that toggle or role onto the wrapper would misrepresent it. [Help text][help] separates required text from a conditional negative icon. USWDS generates feedback without that icon or a caller-selected negative variant. Neither example supplies a contract for these two live and visual outputs.

## Verification at the pinned revision

1. Run `pnpm install --frozen-lockfile`, `pnpm check:adobe` and `pnpm check:cli` with [design-data 0.65.0][cli] on PATH. Installed [Adobe schema][schema] 10.4.0 passed all 47 declarations. Strict dataset validation had no errors or warnings. Separate audit advisories were SPEC-035 (`message` outside the vocabulary), SPEC-073 (draft anatomy) and SPEC-123 (no role, behavior contract or exemption). Structured accessibility, state announcements and triggers are optional under the [format][format].
2. Run `pnpm generate && pnpm build`. From `apps/mcp`, start Vite `preview({mode:'test', preview:{host:'127.0.0.1',port:0}})`. Directly repeat the [discovery assertions][server] and [download checks][docs] for this ID. JSON-RPC `tools/list` on `/mcp/v2` returned only read-only `get_component` with `character-count` in the component enum. For `tools/call` with `{"name":"get_component","arguments":{"component":"character-count"}}`, both `structuredContent` and parsed `content[0].text` deep-equaled the source and the GET at its `$id` path. The [public JSON][download] also matched.
3. Inspect the built `/components/character-count` main HTML. Usage and accessibility preserve all three blocks. The page shows integer type, three required parts, Text input link, both slot meanings, “Unspecified” trigger, state description, package, version and v2 arguments. It repeats the message ambiguity. Category and slot bounds are not displayed.

[source]: https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/character-count.json
[input]: ../../packages/design-data/components/text-input.json
[server]: ../../apps/mcp/test/server.test.mjs#L31-L44
[docs]: ../../apps/mcp/scripts/check-docs.mjs#L61-L75
[download]: https://uswds-mcp.com/design-data/components/character-count.json
[guide]: https://designsystem.digital.gov/components/character-count/
[twig]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-character-count/src/usa-character-count.twig
[js]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-character-count/src/index.js#L62-L265
[sass]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-character-count/src/styles/_usa-character-count.scss
[format]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md
[schema]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json
[field]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/text-field.json
[help]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/help-text.json
[cli]: https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0
