# Footer audit · #74

**Disposition — Mismatch.** The required identity region exists in all three examples, but its description promises an organization name that the stock slim template does not render. The schema and delivery checks passed.

Reviewed [footer.json at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/footer.json) under [#74](https://github.com/IHIutch/uswds-mcp/issues/74) and [#58](https://github.com/IHIutch/uswds-mcp/issues/58). Evidence below uses the [USWDS 3.14.0 Footer source directory](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-footer/src) for relative USWDS paths.

## Slim identity finding

- **Observed.** `anatomy[name=identity].description` says “Shows the organization’s name and logo.” `slots[name=identity].description` reinforces that reading with “The name and logo.” Neither distinguishes sizes.
- **Expected.** [Medium](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/usa-footer.twig) and big use `secondary_section.agency_name` next to the logo and place `heading` with the contact details. [Slim lines 32–40](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/usa-footer--slim/usa-footer--slim.twig#L32-L40) use only `secondary_section.heading` beside the logo. The [slim data](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/usa-footer--slim/usa-footer--slim.json#L24-L29) supply distinct values for both fields.
- **Impact and smallest correction.** A consumer populating only the agency name can leave the slim logo without its visible label. Keep the required region and qualify both descriptions as logo plus agency name for medium/big or contact heading for slim. Authors can still choose an agency name as the heading.
- **Reproduce.** Compare the two values in the slim JSON with the expression inside `.usa-footer__logo-heading` in each template. Follow the big template’s inherited secondary block. The [published slim example](https://designsystem.digital.gov/components/footer/#slim-footer) also shows “Agency Contact Center” beside the image, whose alt is empty.

## Format and model

At the pinned checkout, run `pnpm install --frozen-lockfile`, then `pnpm check:adobe` and, with `design-data 0.65.0` on PATH, `pnpm check:cli`. Both passed. Installed `@adobe/design-data-spec 10.4.0` validated all 47 components including Footer. Strict dataset validation returned no errors or warnings. The separate component audit had no errors.

**Required checks.** The [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [component format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) require one object with URI `$id`, kebab-case `name`, `displayName` and `meta` including category. Footer supplies the canonical download URI, `footer`, `Footer`, category `navigation` and the official guidance URL. The draft version and schema URI identify the format. The web implementation names `usa-footer` and package `@uswds/uswds`, matching the shipped root class and package.

All six parts have distinct names. The container visually encloses all five named children. Its `contains` lists resolve without turning grid wrappers into parts. Under the [anatomy rules](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md), signup is optional, its `presentWhen.options.size` references a declared value (SPEC-074), and its `component` resolves to the separate active [form declaration](../../packages/design-data/components/form.json) (SPEC-106). Each unique slot names its own declared host (SPEC-104). Without `accepts`, `min`, `max` or `collection`, these are optional free-content fills with no declared limit. Required hosts do not require caller fills.

**Advisories only.** SPEC-035 flags custom terms `top`, `signup`, `identity` and `contact`. SPEC-073 includes Footer among 45 draft anatomies. SPEC-123 reports no role, behavior contract or exemption. None establishes a required failure.

## USWDS meaning and coverage

- **Purpose and layout.** The description and purpose/guideline blocks match [USWDS guidance](https://designsystem.digital.gov/components/footer/#guidance) on useful onward links, a short slim list and grouped big navigation. The summary omits medium’s social/contact use case and the recommendation to use big above five links. This is guidance, not a link-count constraint. `options.size` correctly enumerates three strings. [Stories](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/usa-footer.stories.js) select medium as Default with an empty modifier in `usa-footer.json`. Slim and big use `usa-footer--slim` and `usa-footer--big`. The optional default is absent, so clients cannot infer medium from JSON alone.
- **Regions.** All examples have a footer, return link, labeled navigation, logo region and contact links. Optional `top` and `contact` describe author discretion. The examples always include them and expose no switches. Slim places phone and email alongside navigation in the primary section and omits social links. Medium and big place the address and `_includes/usa-social-nav.twig` in the secondary section. The broad contact slot describes the union and leaves that placement implicit. The [big primary block](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/usa-footer--big/usa-footer--big.twig) pairs navigation and signup in tablet 8/4 columns. `_includes/usa-signup.twig` contains a labeled email field and submit button in a form. This supports the big-only form reference as a sibling of navigation.
- **Group ownership.** `_includes/usa-footer-nav-primary.twig` gives slim and medium a flat list of anchors. The [big navigation include](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/_includes/usa-footer-nav-primary--big.twig) repeats sections within the labeled nav. Each topic heading owns an adjacent list from that link’s `secondary_nav`. The navigation slot correctly owns those groups, separately from identity and contact. It gives no machine-readable topic/list structure or big-only grouping rule.
- **Spectrum comparison.** No direct Footer counterpart in [Spectrum 4.28.1](https://github.com/adobe/spectrum-design-data/tree/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components). [Side navigation](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/side-navigation.json) illustrates an items collection with repeated item and disclosure anatomy. Footer accepts whole navigation content and declares no items array. A collection binding would require that option. USWDS supplies its own footer behavior, so an embedded Accordion reference would misidentify the owner.
- **Accessibility and states.** `accessibility.intents: ["navigate"]` fits the links. The accessibility block recommends a nav label, logical tab order and narrow-width testing. Both includes use `aria-label` with a Footer navigation fallback. The page footer and its nested nav have distinct semantics. The declaration leaves native landmarks, individual disclosures, controlled lists and expansion implicit. Expansion belongs to each big topic at narrow widths. A single footer-wide state or caller option would lose that distinction. No general keyboard or assistive-technology certification is implied.

## Reproducible checks

**Responsive behavior.** In a local HTML document load installed `@uswds/uswds/dist/css/uswds.min.css`, insert `packages/usa-footer/src/test/template.html` from the same package and load `dist/js/uswds.min.js` after it. In the browser resize to 479 CSS px. The first two nav headings became buttons with `aria-expanded=false`, each controlling its adjacent list by ID. Both lists computed to `display:none`. Click first, second, second. Visible lists were first only, second only, then neither. At 480 px both reverted to h4 headings without expansion attributes and both lists computed to block. This matches [initialization, resize and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/index.js) and the [collapsed adjacent-list rule](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-footer/src/styles/_usa-footer.scss#L127-L135).

**Delivery.** Ran `pnpm docs:build` and the following focused equivalent of the [discovery test](../../apps/mcp/test/server.test.mjs) and [download check](../../apps/mcp/scripts/check-docs.mjs) from the repository root. The only advertised tool was `get_component`. Its enum included Footer and all four JSON values were deeply equal. The download uses the canonical path on the local baseline build.

```sh
cd apps/mcp
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
const client = new Client({ name: 'footer', version: '1' })
try {
  await server.listen()
  const base = server.resolvedUrls.local[0]
  await client.connect(new StreamableHTTPClientTransport(new URL('/mcp/v2', base)))
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(t => t.name), ['get_component'])
  assert(tools[0].inputSchema.properties.component.enum.includes('footer'))
  const src = JSON.parse(readFileSync('../../packages/design-data/components/footer.json'))
  const result = await client.callTool({ name: 'get_component', arguments: { component: 'footer' } })
  const download = await fetch(new URL(new URL(src.$id).pathname, base))
  for (const value of [await download.json(), result.structuredContent, JSON.parse(result.content[0].text)])
    assert.deepEqual(value, src)
} finally {
  await client.close()
  await server.close()
}
JS
```

**Reference page.** Inspect the rendered main element in `apps/mcp/docs/.vitepress/dist/components/footer.html`. Usage reproduces the purpose and layout advice. Options lists all three strings without a default. Anatomy distinguishes required, optional and conditional parts, shows the big condition and links Form. Content slots preserve all three descriptions. Accessibility reproduces the advice and navigate action. Design data identifies the package, version, class and v2 call. The download targets `/design-data/components/footer.json`. The page carries forward the slim wording and leaves containment implicit. No independent delivery discrepancy or material unresolved check remained.
