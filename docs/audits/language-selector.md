# Language selector audit

**Disposition — Justified difference.** USWDS offers a direct action or a disclosure containing navigation links. The [declaration][source] correctly describes these purposes without adopting Spectrum's selectable-value model. Stock USWDS leaves the translation destinations and direct action to the site. Neither the declaration nor the generated page promises automatic navigation.

Reviewed [#83](https://github.com/IHIutch/uswds-mcp/issues/83) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58) at `a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc`, USWDS 3.14.0, MCP v2 only.

## Format and diagnostics

With the frozen lockfile, `pnpm check:adobe` passed all 47 declarations including anatomy and states against installed `@adobe/design-data-spec` 10.4.0. With Adobe `design-data` 0.65.0 on PATH, `pnpm check:cli` passed strict dataset validation and the separate component audit had no errors.

- The [component format][format] requires schema validation and one object with a URI `$id`, kebab-case `name`, `displayName` and `meta.category`. The canonical JSON URI, `language-selector`, Language selector and navigation satisfy these. The schema URI, draft version and optional documentation URL match their targets. The description and purpose identify translation access.
- `implementations[0]` supplies the required platform, component name and package reference. The web name `usa-language-selector` identifies the [package module][module] in `@uswds/uswds`. The markup wrapper is `.usa-language-container`. The module forwards button and accordion styles.
- The [anatomy rules][anatomy] and [state model][states] require unique kebab-case names. All names resolve. The required trigger is unconditional. Both optional parts reference the declared `expanded` state (SPEC-074). The [Button declaration][button] exists, is distinct and active (SPEC-106). Both uniquely named slots reference their matching parts (SPEC-104). No collection or restricted fills are declared.
- **Advisories only.** SPEC-035 flags all three anatomy terms (`trigger`, `list`, `option`) outside Spectrum's registry. Each has a description. SPEC-073 includes this entry among 45 with draft anatomy. SPEC-123 reports no accessibility role, behavior contract or exemption. A single role for the whole assembly would obscure the native button, list and link semantics.

## Evidence by field

| Fields | USWDS 3.14.0 evidence and assessment |
| --- | --- |
| `documentBlocks[0..2]` | [Official guidance][guide] supports consistent placement, one visible alternative for two equivalent languages and a list for three or more. The accessibility block correctly calls for language marking, grouped links and a disclosure associated by ID and expansion state. The guide adds page-level language, contrast and cautions about incomplete translations. A site with only one available language has no alternative to offer. |
| `options.isUnstyled` | The camelCase boolean has the required `is` prefix. Default false matches the [ordinary disclosure][multi]. True maps to `usa-button--unstyled` in the [text treatment][plain], still a button. Secondary navigation is a use case. The [header][header] also switches treatments between mobile and desktop with separate control IDs. The [Sass][sass] sizes the small variant and positions the container. This option describes appearance, independent of language count and open state. |
| `anatomy[0].component`, `slots[0].part` | The [two-language template][direct] puts a language-marked span inside a native button with no href or disclosure attributes. Its [data][data] supplies Español and es. The other templates use a button labeled Languages. Both host the trigger text. An unconditional Button reference fits both, including the link-like unstyled treatment. |
| `anatomy[1].contains`, `anatomy[2]`, `slots[1]` | The [submenu][multi] visually frames repeated anchors. [Sass][sass] gives the list a background and width and each anchor its own padding, color and hover treatment. The option slot belongs to the individual choice. Language spans can include a native name and English gloss. The final link to additional content uses separate `more` text. The slot describes the common label, leaving that extra destination and URLs unspecified. |
| `states[]`, `anatomy[1..2].presentWhen.states` | Only the disclosure has open/closed states. [Runtime handlers][js] toggle the controlled list, dismiss on outside click or focus exit and handle Escape. The [toggle utility][toggle] synchronizes `aria-expanded` with `hidden`. Adobe defines presence by what is drawn, so both expanded-only conditions hold even though collapsed nodes remain mounted. Omitted `trigger` means unspecified. These are runtime interactions, with collapsed initial markup. |
| `accessibility.intents` | [Adobe intents][intents] describe purposes. Navigation belongs to configured language changes and link destinations. Expand and collapse belong to the disclosure button. The template uses a nested unordered list, ordinary anchors and language-marked spans. There is no selected form value, menuitem role or implied arrow-key selection contract. |

### Spectrum comparison and limits

In Spectrum 4.28.1, [Menu][menu] binds its default slot to repeated `menu-item` parts through `items` and conditions checkmarks on selection. [Picker][picker] embeds a field label conditionally, models a value and placeholder, and declares combobox semantics with select and expand intents. USWDS shares the embedded-part and conditional-visibility techniques. Its [stories][stories] choose different templates and supply links. Importing selection state or a combobox role would change the interaction.

The declaration leaves the pattern choice in guidance. A generator cannot infer the full markup from `isUnstyled` alone or derive link destinations from the free-content slots. A useful clarification would scope the states to the disclosure and say that the host wires the direct action and replaces placeholder URLs. The format permits a partial API. No confirmed required-rule violation, misleading field or delivery discrepancy surfaced. Actual translation routing requires a consuming site's handlers and URLs and falls outside this stock component check.

## Reproduction and results

1. At the revision above run `pnpm install --frozen-lockfile`, the two Adobe checks above and `pnpm build`. From `apps/mcp`, start Vite's programmatic `preview({mode:'test',preview:{host:'127.0.0.1',port:49884,strictPort:true}})` against the build. Use the returned local origin for every request. This checks the pinned Worker independently of later production changes.
2. Following the [discovery test][test] and [download check][docs], POST JSON-RPC 2.0 with numeric ID, JSON content type and Accept `application/json, text/event-stream` to `/mcp/v2`. For `tools/list` with empty params the sole tool was `get_component` and its `inputSchema.properties.component.enum` included `language-selector`. For `tools/call` use `{"name":"get_component","arguments":{"component":"language-selector"}}`. Node's `assert.deepStrictEqual` passed for each of `result.structuredContent`, parsed `result.content[0].text` and parsed GET of the [canonical download][download] path against the parsed source file.
3. GET [the reference path][page] and inspect the rendered main text and links. Usage preserves purpose, threshold and placement. Options shows boolean and false. Anatomy links Button and shows both conditional parts only when expanded. The two slot labels, open/closed descriptions with “Unspecified” triggers, accessibility guidance, three actions, module, version, lookup example and download agree. The page summarizes containment and slot ownership implicitly through descriptions and matching names.
4. In `apps/mcp`, use the installed `twig` package to render the [direct][direct] and [three-or-more][multi] Twig files with their same-basename JSON files. Place both in a UTF-8 page followed by an outside button. Load stock `dist/css/uswds.min.css` and `dist/js/uswds.min.js` from the installed USWDS package. Serve on loopback (used port 49883). Focus and click Español. The URL stayed fixed and no list opened. Click Languages. The button changed from false to true, the controlled list lost `hidden`, and its client rect count changed from zero to one. Eight anchors existed throughout. Focus the first anchor and dispatch a bubbling `keydown` with `key: "Escape"`, as in the [upstream test][escape]. The list hid, expansion returned to false and focus returned to Languages. Reopening and clicking the trigger again or moving focus outside also closed it.

[source]: https://github.com/IHIutch/uswds-mcp/blob/a80dc55/packages/design-data/components/language-selector.json
[button]: https://github.com/IHIutch/uswds-mcp/blob/a80dc55/packages/design-data/components/button.json
[test]: https://github.com/IHIutch/uswds-mcp/blob/a80dc55/apps/mcp/test/server.test.mjs#L31-L44
[docs]: https://github.com/IHIutch/uswds-mcp/blob/a80dc55/apps/mcp/scripts/check-docs.mjs
[download]: https://uswds-mcp.com/design-data/components/language-selector.json
[page]: https://uswds-mcp.com/components/language-selector
[guide]: https://designsystem.digital.gov/components/language-selector/
[format]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md
[anatomy]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md
[states]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/state-model.md
[intents]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/accessibility.md
[menu]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/menu.json
[picker]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/picker.json
[module]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/_index.scss
[toggle]: https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/js/utils/toggle.js
[direct]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/usa-language-selector.twig
[data]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/usa-language-selector.json
[stories]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/usa-language-selector.stories.js
[js]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/index.js
[sass]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/styles/_usa-language-selector.scss
[escape]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/test/language-selector.spec.js
[multi]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/usa-language-selector--three-or-more/usa-language-selector--three-or-more.twig
[plain]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/usa-language-selector--unstyled/usa-language-selector--unstyled.twig
[header]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-language-selector/src/usa-language-selector--header/usa-language-selector--header.twig
