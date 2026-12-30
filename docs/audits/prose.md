# Prose audit · #90

**Disposition — Justified difference.** At [a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc][source], Prose describes one CSS context for mixed HTML. Spectrum models individual text runs. The USWDS wrapper and free content slot preserve that distinction. No confirmed mismatch or material unknown remains under [#58](https://github.com/IHIutch/uswds-mcp/issues/58).

## Format and field evidence

With the frozen lockfile, `pnpm check:adobe` passed all 47 component declarations against installed `@adobe/design-data-spec` 10.4.0. With [design-data 0.65.0](https://github.com/adobe/spectrum-design-data/releases/tag/design-data-cli%400.65.0) on PATH, `pnpm check:cli` passed strict dataset validation with no errors or warnings and the separate component audit with no errors.

**Advisories.** SPEC-073 includes Prose among 45 entries with draft anatomy. SPEC-123 reports no accessibility role, behavior contract or exemption. A maintainer can record anatomy review and consider an exemption for this styling class. Assigning a fixed role would misrepresent the range of host elements.

| [Declaration][source] | Assessment against the [schema][schema], [format][format] and USWDS 3.14.0 |
| --- | --- |
| `$id`, `name`, `displayName`, `meta` | Required URI, kebab-case ID `prose`, label Prose and required category `typography` are present. The optional documentation URL reaches [USWDS guidance][guide]. The schema URI and draft version match the Spectrum examples. |
| `description`, `documentBlocks[0..1]` | Purpose and CMS guidance agree with the [Sass][sass] and [example][example]. Apply the class to a container. Direct children select the main blocks. Inheritance and list and table descendants extend the effect as detailed below. |
| `implementations[0]` | Required platform and component name are `web` and `usa-prose`. The published package `@uswds/uswds` supplies the required implementation reference. The name identifies a class. The [Twig entry][twig] includes a typesetting example using ordinary sections. |
| `anatomy[0]`, `slots[0]` | The required named part `content` is the host that sets the context. The single slot has a unique name matching its declared owner (`part: "content"`, SPEC-104). Absent `min`, `max` and `accepts` allow zero or more free fills. A required host does not require a heading or any particular child. Native lists and tables need no embedded component reference (SPEC-106). |
| `options`, `states`, conditions | No instance settings, defaults, visibility switches or Prose event handlers are implied. Theme font and margin variables are Sass inputs. Sibling spacing follows document order. Table-specific selectors do not give Prose a sorting interaction. |
| `documentBlocks[2]`, `accessibility` | The advice to retain semantic headings and lists is sound. Authors choose ranks by document hierarchy. The example progresses from a page heading to subsections. CSS neither chooses nor repairs levels. The wrapper adds no focus stop, keyboard contract or ARIA role. The optional structured accessibility object is absent. |

Spectrum 4.28.1 [Body][body] and [Heading][heading] both use required `container` and `text` parts, `focusable: false`, and options for script, size, emphasis and family. Heading also models weight. Their text-run options and defaults would imply unsupported controls here. USWDS styles several independently authored elements together.

## Scope check

The [stylesheet][sass] sets type on the host, applies dedicated styles to direct `h1`–`h6`, `p`, `ul`, `ol` and `table` elements, and spaces adjacent children via `* + *` with heading overrides. List and table mixins reach nested lists, items, captions, headers and cells. The guideline identifies where to place blocks correctly. Its examples and `slots[0].description` leave tables implicit. An optional clarification could name tables and explain descendant styling so readers do not infer a hard inheritance boundary.

Reproduce in Chrome with only the installed 3.14.0 `dist/css/uswds.min.css` in a style element, JavaScript disabled and this body. Inspect computed styles, then remove the class and compare.

```html
<section class="usa-prose">
  <h3>Title</h3><p>A</p><div><p>B</p></div>
  <ul><li>C</li><li>D</li></ul>
  <table><tr><td>E</td></tr></table>
</section>
```

Chrome 159 reported a max-width of about 596px on A and both list items, and `none` on B. The cell had a 1px top border. Without the class all four max-widths were `none` and the border was 0px. The styled accessibility tree retained a level-three heading, two paragraphs, a list with two items and a table with a cell. This isolates scope and native semantics without a runtime.

## MCP v2 and generated reference

Run `pnpm install --frozen-lockfile` and `pnpm docs:build` at the baseline. I used the following direct equivalent of the [discovery test][test] from `apps/mcp` with an ephemeral port. All assertions passed. The download was the built asset at the [canonical URL][download] path, so the result is independent of production deployment changes.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
const client = new Client({ name: 'audit', version: '1' })
try {
  await server.listen()
  const url = new URL('/mcp/v2', server.resolvedUrls.local[0])
  await client.connect(new StreamableHTTPClientTransport(url))
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(t => t.name), ['get_component'])
  assert.equal(tools[0].annotations.readOnlyHint, true)
  assert.ok(tools[0].inputSchema.properties.component.enum.includes('prose'))
  const r = await client.callTool({ name: 'get_component', arguments: { component: 'prose' } })
  const read = path => JSON.parse(readFileSync(path, 'utf8'))
  const src = read('../../packages/design-data/components/prose.json')
  assert.deepEqual(read('docs/.vitepress/dist/design-data/components/prose.json'), src)
  assert.deepEqual(r.structuredContent, src)
  assert.deepEqual(JSON.parse(r.content[0].text), src)
} finally {
  await client.close()
  await server.close()
}
JS
```

Open `apps/mcp/docs/.vitepress/dist/components/prose.html` in Chrome to inspect the built [reference][page]. The rendered title, summary, guidance link and both JSON links matched. Usage reproduced the purpose and direct-child advice. Anatomy marked the host required, Content slots described the mixed content separately, and Accessibility preserved the semantic guidance. Design data showed USWDS 3.14.0, the class and package, and the correct `/mcp/v2` call with `{"component":"prose"}`. No extra interaction or option appeared.

[source]: https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/prose.json
[test]: https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/apps/mcp/test/server.test.mjs#L25-L44
[format]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md
[schema]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json
[body]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/body.json
[heading]: https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/heading.json
[sass]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-prose/src/styles/_usa-prose.scss
[twig]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-prose/src/usa-prose.twig
[example]: https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-type-setting/src/usa-type-setting.twig
[guide]: https://designsystem.digital.gov/components/prose/
[download]: https://uswds-mcp.com/design-data/components/prose.json
[page]: https://uswds-mcp.com/components/prose
