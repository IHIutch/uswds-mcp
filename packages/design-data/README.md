# USWDS Design Data

One independent [Accordion declaration](components/accordion.json) for USWDS Core 3.14.0 and the USWDS Tailwind React and vanilla implementations. Read the JSON directly without installing dependencies. This package owns the declaration and tests published implementations. The [MCP generator](../../apps/mcp/scripts/write-accordion.mjs) consumes its exports through a local workspace dependency.

## Run the Accordion comparison

Read the [generated reference](docs/accordion.md) to compare markup, configuration, styling hooks, expected interactions and manual review steps. All three adapters use public package entry points pinned in [package.json](package.json). No sibling checkout or Tailwind build is required. With Node 24.22+ and pnpm 12, run the following from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm --filter uswds-design-data exec playwright install chromium
pnpm check:accordion-data
```

The [CI workflow](../../.github/workflows/conformance.yml) runs the same checks. The command runs offline data tests, typechecks the adapters, checks the generated reference for drift and executes the Chromium suite. Use `pnpm --filter uswds-design-data exec vitest run uswds.browser` for stock USWDS alone. To update the reference after editing the declaration or changing a package pin, run `pnpm generate` and review the diff.

The [runner](conformance/accordion/contract.ts) exercises the same scenarios against [stock USWDS](conformance/accordion/uswds.browser.ts), [React](conformance/accordion/react.browser.tsx) and [vanilla JS](conformance/accordion/vanilla.browser.ts). Each scenario mounts a fresh instance. The runner checks the complete open set, visibility, ARIA relationships and expected focus. It locates panels independently of the trigger IDs so swapped associations fail. Run the manual checks on a real page as well.

For a new browser expectation, update the declaration, [reference checks](contract.mjs) and the runner’s assertion registry together. Unknown and missing assertions fail even when running Vitest directly. Library-specific unit tests stay with their implementations. A green comparison covers the pinned releases and says nothing about unpublished changes.

## Package exports

Use `uswds-design-data/accordion.json` for the declaration and `uswds-design-data/accordion.schema.json` for the USWDS extension schema. In Node, `validate` from `uswds-design-data/validate` checks the declaration’s extension and references, then returns the resolved settings as a map. The JSON can be read without the Node validator.

## Format

Follow Adobe’s [component declaration](https://opensource.adobe.com/spectrum-design-data/spec/component-format/) and [dataset layout](https://opensource.adobe.com/spectrum-design-data/spec/dataset-layout/) when a modeling decision is ambiguous. Each web implementation has its own package and implementation ID. The [system color](tokens/color-system.tokens.json) supplies a literal RGB value and the [theme color](tokens/color-theme.tokens.json) refers to it by UUID. The structured names follow the [token format](https://opensource.adobe.com/spectrum-design-data/spec/token-format/). The neutral role describes the theme color and `legacyKey` preserves each USWDS Sass key.

The `com.uswds-mcp` extension retains the original namespace. Its `formatVersion` is independent of the Adobe draft and the USWDS release (`version`). The [extension schema](accordion.schema.json) checks its shape and [reference checks](contract.mjs) validate links and scenario inputs. A logical item is a trigger and its content, with no mandatory item wrapper. Only `allowMultiple` is shared across all implementations. Border and icon position are Core options.

The scenarios express the observed open sets and focus across multiple DOM elements. They are USWDS conformance cases, separate from Adobe’s [draft behavior format](https://opensource.adobe.com/spectrum-design-data/spec/behavior-contract/). The React and vanilla mappings describe their own inputs and styling hooks. The Core bindings preserve the validator’s rule paths. Pinned implementation evidence and dated guidance are under `evidence`. Manual checks still require people to review a real page.

## Accordion defaults

[Accordion relationships](relationships/accordion.json) follow Adobe’s [relationship format](https://opensource.adobe.com/spectrum-design-data/spec/relationship-format/). The trigger background and the content border when `bordered` is true refer to the same theme alias. The relationship extension identifies the Sass setting. The [resolver](resolve.mjs) follows UUID aliases and rejects type mismatches, cycles and incompatible option conditions.

| Sass setting suffix | Default | Stock USWDS behavior |
| --- | --- | --- |
| `button-background-color` | `base-lightest` | The resting trigger background uses `gray-5` (#f0f0f0). |
| `border-color` | `base-lightest` | A bordered panel uses the same gray on the left, right and bottom. |
| `background-color` | `default` | USWDS looks up the body background. The semantic key `body-background` represents that lookup and resolves to `white` (#ffffff). |
| `border-width` | `0.5` | The [spacing key](tokens/spacing.tokens.json) `05` is half a grid unit, 0.25rem. |
| `font-family` | `body` | The [body role](tokens/typography.tokens.json) selects `sans`, then `source-sans-pro`. Source Sans Pro Web leads the fallback stack. |
| `icon-position` | `start` | This logical option follows reading direction. An explicit start or end modifier overrides it. |

The component declaration records each Sass input. Five settings have Adobe token relationships. The sixth selects an option. The checks cover the stock theme, with the resting colors measured away from hover. Agency overrides require checking the compiled project stylesheet.

## Adobe CLI checks

With [design-data 0.65.0](https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0) on PATH, export `SCHEMAS` to the pinned checkout’s `packages/design-data-spec/schemas` directory. The check runs strict dataset validation and a separate component audit with explicit paths. It also compares each resolved UUID chain and value with Adobe’s [batch resolver](https://github.com/adobe/spectrum-design-data/blob/ac2f76e914f3252692bab82fe5544e4a8fc40483/sdk/cli/README.md#read-only-value-resolution-batches).

```sh
pnpm check:cli
```

The additional audit reports Spectrum vocabulary advisories for `disclosure`, `root` and `trigger` (SPEC-034/035), draft anatomy (SPEC-073), and the absence of a component role or Adobe behavior contract (SPEC-123). The group contains native buttons. Adding a button role to the entire group would misrepresent the markup.

## Update a release

Use Node 24 and pnpm. Run `pnpm check:css` after installation with local Chrome (or set `CHROME_CHANNEL` to an installed Playwright channel). This verifies the upstream Sass defaults and system color map, then loads the distributed USWDS CSS in a browser and checks all six defaults, bordered and unbordered panels, and expanded and collapsed icons in both reading directions.

Run `pnpm install --frozen-lockfile`, `pnpm test` and `pnpm check:adobe`. The last check fetches the [pinned Adobe schemas](https://github.com/adobe/spectrum-design-data/tree/ac2f76e914f3252692bab82fe5544e4a8fc40483/packages/design-data-spec/schemas) and checks standalone states and anatomy parts as well as the complete component. Run `pnpm check:upstream` to detect changes at the published draft URLs before advancing the pin.

Run `pnpm generate` from the repository root and review [the generated comparison](docs/accordion.md). Verify both packages with `pnpm check`, then run `pnpm check:accordion-schema` and `pnpm docs:test` for the MCP output. Commit any affected consumers alongside the data. Tailwind remains an external implementation.

## Earlier file history

The workspace imported the original repository in merge `6bdd86b`, preserving commit IDs and their original paths. Path-based logs can stop at that merge. From the workspace root, use the original tip and a path relative to the former repository to see earlier changes.

```sh
git log 4b24a87 -- components/accordion.json
```
