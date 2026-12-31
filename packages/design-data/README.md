# USWDS Design Data

The [component declarations](components/) cover the USWDS 3.14.0 catalog. Read the JSON directly or import the validated catalog from `uswds-design-data/components`. The [MCP generator](../../apps/mcp/scripts/generate.mjs) uses that catalog for the docs, JSON downloads and MCP v2.

## Run the Accordion conformance checks

Read the [generated reference](docs/accordion.md) for markup, configuration, styling hooks, expected interactions and manual review steps. The suite uses the public USWDS package pinned in [package.json](package.json). With Node 24.22+ and pnpm 12, run the following from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm --filter uswds-design-data exec playwright install chromium
pnpm check:accordion-data
```

The [CI workflow](../../.github/workflows/conformance.yml) runs the same checks. The command runs offline data tests, typechecks the browser tests, checks the generated reference for drift and executes the Chromium suite. To update the reference after editing the declaration or changing a package pin, run `pnpm generate` and review the diff.

The [runner](conformance/accordion/contract.ts) exercises the scenarios against [stock USWDS](conformance/accordion/uswds.browser.ts). Each scenario mounts a fresh instance. The runner checks the complete open set, visibility, ARIA relationships and expected focus. It locates panels independently of the trigger IDs so swapped associations fail. Run the manual checks on a real page as well.

For a new browser expectation, update the declaration, [reference checks](contract.mjs) and the runner’s assertion registry together. Unknown and missing assertions fail even when running Vitest directly.

## Package exports

The [markup specifications](markup/) define the v1 validator rules in TypeScript. The extended Accordion contract reuses its markup specification.

Use `uswds-design-data/accordion.json` for the plain visual declaration, `uswds-design-data/accordion-with-contract` for the v1 markup contract and `uswds-design-data/accordion.schema.json` for the USWDS extension schema. In Node, pass the contract export to `validate` from `uswds-design-data/validate` to check the extension and references and return the resolved settings as a map.

The contract export uses a versioned `pkg:` identifier for the module inside this package. The plain declaration and the extended download each have their own HTTPS identifier. The extended download adds MCP examples, settings and guidance to the contract.

## Format

Follow Adobe’s [component declaration](https://opensource.adobe.com/spectrum-design-data/spec/component-format/) and [dataset layout](https://opensource.adobe.com/spectrum-design-data/spec/dataset-layout/) when a modeling decision is ambiguous. The [system color](tokens/color-system.tokens.json) supplies a literal RGB value and the [theme color](tokens/color-theme.tokens.json) refers to it by UUID. The structured names follow the [token format](https://opensource.adobe.com/spectrum-design-data/spec/token-format/). The neutral role describes the theme color and `legacyKey` preserves each USWDS Sass key.

The `com.uswds-mcp` extension retains the original namespace. Its `formatVersion` is independent of the Adobe draft and the USWDS release (`version`). The [extension schema](accordion.schema.json) checks its shape and [reference checks](contract.mjs) validate links and scenario inputs. A logical item is a trigger and its content, with no mandatory item wrapper.

The scenarios express the observed open sets and focus across multiple DOM elements. They are USWDS conformance cases, separate from Adobe’s [draft behavior format](https://opensource.adobe.com/spectrum-design-data/spec/behavior-contract/). The Core bindings preserve the validator’s rule paths. Pinned implementation evidence and dated guidance are under `evidence`. Manual checks still require people to review a real page.

## Accordion defaults

[Accordion relationships](relationships/accordion.json) follow Adobe’s [relationship format](https://opensource.adobe.com/spectrum-design-data/spec/relationship-format/). The trigger background and the content border when `isBordered` is true refer to the same theme alias. The relationship extension identifies the Sass setting. The [resolver](resolve.mjs) follows UUID aliases and rejects type mismatches, cycles and incompatible option conditions.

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

With [design-data 0.65.0](https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0) on PATH, run the check using the schemas from the installed spec package. Set `SCHEMAS` to override that directory. The check runs strict dataset validation and a separate component audit. It also compares each resolved UUID chain and value with Adobe’s [batch resolver](https://github.com/adobe/spectrum-design-data/blob/ac2f76e914f3252692bab82fe5544e4a8fc40483/sdk/cli/README.md#read-only-value-resolution-batches).

```sh
pnpm check:cli
```

The additional audit reports advisories about Spectrum vocabulary, draft anatomy, slot naming and accessibility metadata. Check them against the USWDS source. For example, Accordion contains native buttons. Assigning the entire group a button role would misrepresent the markup.

## Update a release

Use Node 24 and pnpm. Run `pnpm check:css` after installation with local Chrome (or set `CHROME_CHANNEL` to an installed Playwright channel). This verifies the upstream Sass defaults and system color map, then loads the distributed USWDS CSS in a browser and checks all six defaults, bordered and unbordered panels, and expanded and collapsed icons in both reading directions.

Run `pnpm install --frozen-lockfile`, `pnpm test` and `pnpm check:adobe`. The Adobe check uses the pinned [`@adobe/design-data-spec`](https://www.npmjs.com/package/@adobe/design-data-spec) package to validate the dataset offline, including standalone states and anatomy parts. Run `pnpm check:upstream` to compare the installed schemas with the published draft URLs before updating the package.

Run `pnpm generate` from the repository root and review [the generated reference](docs/accordion.md). Verify both packages with `pnpm check`, then run `pnpm check:accordion-schema` and `pnpm docs:test` for the MCP output. Commit any affected consumers alongside the data.

## Earlier file history

The workspace imported the original repository in merge `6bdd86b`, preserving commit IDs and their original paths. Path-based logs can stop at that merge. From the workspace root, use the original tip and a path relative to the former repository to see earlier changes.

```sh
git log 4b24a87 -- components/accordion.json
```
