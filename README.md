# USWDS MCP

An independent reference for developers using coding agents with the U.S. Web Design System. The Worker serves 45 USWDS 3.14.0 examples across ten components, implementation review guidance and Sass settings over Streamable HTTP. It also checks rendered markup against the same component specifications.

[Private project](https://github.com/users/IHIutch/projects/10) · [MVP milestone](https://github.com/IHIutch/uswds-mcp/milestone/1) · [Roadmap and release checks](ROADMAP.md)

## Connect to the prototype

Use `https://uswds-mcp.jbhutch01.workers.dev/mcp` as a Streamable HTTP endpoint in an MCP client. This public, read-only prototype requires no credentials. Reference tools accept IDs. The optional validator receives the HTML you supply. The endpoint is intended for MCP requests, not browser navigation.

```json
{
  "mcpServers": {
    "uswds": {
      "url": "https://uswds-mcp.jbhutch01.workers.dev/mcp"
    }
  }
}
```

Try asking “Give me a bordered USWDS accordion I can paste into a page.”

| Tool | Example arguments |
| --- | --- |
| `list_components` | `{}` |
| `list_examples` | `{"component":"accordion"}` |
| `get_example` | `{"component":"accordion","exampleId":"bordered"}` |
| `get_component_api` | `{"component":"accordion"}` |
| `styling_guide` | `{"component":"accordion"}` |
| `validate_component` | `{"component":"alert","html":"<div class='usa-alert'></div>"}` |

## Component coverage

Run `validate_component` once per component ID on a mixed page. For example, checking Card leaves links styled as buttons to a separate Button check.

| Specification | Examples | Static checks include | Still needs review |
| --- | ---: | --- | --- |
| [Accordion](src/components/accordion.ts) | 5 | Headings, trigger attributes and panel references | Keyboard behavior and synchronized state |
| [Alert](src/components/alert.ts) | 9 | Body, text, heading elements and modifier placement | Announcement timing and urgency |
| [Checkbox](src/components/checkbox.ts) | 2 | Input type, unique IDs, label references and tile placement | Group labels, order and interaction |
| [Button](src/components/button.ts) | 10 | Explicit native button type or nonempty link destination | Accessible names, activation and form intent |
| [Breadcrumb](src/components/breadcrumb.ts) | 2 | Navigation label attribute, ordered list, ancestor links and final item's `aria-current="page"` | Label resolution, hierarchy, current styling and truncation |
| [Card](src/components/card.ts) | 3 | Container, header and media structure, heading elements and modifiers | Reading order, image alternatives and nested actions |
| [Text input](src/components/text-input.ts) | 5 | Explicit label, unique ID, description IDs and error message association | Input type, hint content, announcements and disabled behavior |
| [Radio buttons](src/components/radio.ts) | 2 | Option labels, fieldset and legend, shared name and at most one initial selection | Form ownership, distinct submitted values and keyboard interaction |
| [Banner](src/components/banner.ts) | 4 | Accordion wrapper, companion classes, button state and panel ID | Site eligibility, language, images and keyboard toggling |
| [Modal](src/components/modal.ts) | 3 | Openers, unique dialog and heading IDs, description references and dismissal controls | Focus behavior, Escape, action handlers and accessible names |

For `modal`, supply server-rendered HTML before USWDS moves attributes to its dialog wrapper. Include the opener alongside the dialog. The supported pattern uses a heading inside the dialog, one or more `data-open-modal` triggers and at least one `data-close-modal` action. Programmatic-only dialogs and custom dismissal mechanisms are outside this pattern. Use `banner` to check the embedded banner accordion.

Use `text-input` and `radio` as the form component IDs. Text Input covers single-line fields with explicit USWDS labels. Radio assumes one question per fieldset and counts individual options. Include the surrounding fieldset and referenced labels or messages when checking fragments.

Use `list_examples` for IDs. The generator renders [USWDS 3.14.0](https://github.com/uswds/uswds/tree/v3.14.0/packages) templates. Checkbox, Radio, Text Input and Button links use Twig arguments with a null JSON fixture path. Text Input extracts the single-line field from a paired input and textarea demo. Button variants inherit Storybook defaults. Breadcrumb demos use a normalized navigation label and placeholder destinations. See [USWDS notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md) when using assets.

**Prototype API change.** Accordion parts previously called `button` and `panel` are now `trigger` and `content`. Attribute definitions are structured objects. See the [component specification](src/components/README.md) for semantics and examples.

## Review a PHP template or HTML snippet

Try this prompt in a project with an accordion.

> Use the USWDS MCP to review my accordion template. I render it twice on one page. Check the headings, button and panel relationships, initial state and whether two panels can stay open. Point to specific lines, suggest the smallest fix and tell me what still needs browser testing. Which Sass setting changes the button background?

The agent compares your source with `get_component_api` and `get_example` in its own workspace. This workflow sends only IDs. Keep template source and private content out of remote tool calls.

For example, a PHP loop with `aria-controls="panel-<?= $i ?>"` can look correct within one instance. If each instance restarts at zero, the second one will duplicate IDs. Use an instance prefix and a row key, and escape the identical value in both attributes. Likewise, `data-allow-multiple="false"` still enables multiple open panels. Omit the attribute to disable the behavior.

The [PHP fixture](test/fixtures/benefits.php) is a local adaptation. To refresh the [rendered HTML](test/fixtures/benefits.html) after edits, run `php test/fixtures/benefits.php > test/fixtures/benefits.html`. The browser test uses that snapshot so PHP is optional.

For the button background, `styling_guide` reports `$theme-accordion-button-background-color` and its pinned Sass default, `base-lightest`. The panel background uses a separate setting. Font family and icon position are listed as unsupported by this guide.

## Validate rendered HTML

**Calling the hosted `validate_component` sends markup to a public endpoint.** Use only shareable, sanitized HTML. The validator uses an inert HTML parser. It does not execute scripts, load resources, log the submitted markup or echo it in findings. For private pages, use the local function below or connect your client to the local Worker.

For example, this checkbox label points to a missing ID.

```json
{
  "component": "checkbox",
  "scope": "document",
  "html": "<div class='usa-checkbox'><input class='usa-checkbox__input' type='checkbox' id='email'><label class='usa-checkbox__label' for='mail'>Email</label></div>"
}
```

The finding `checkbox.parts.label.attributes.for.references` identifies the label and suggests matching the input ID. Change `for='mail'` to `for='email'` and run the same check again.

- Default `fragment` scope treats absent external targets and missing surrounding context as unknown. Include the complete component subtree to check required children. Use `document` when the entire page is present. Missing targets then become errors.
- `valid` is `false` for errors, `null` for unresolved checks without errors, and `true` when static checks pass. Warnings can accompany a pass. Always read `manualChecks` for contextual and interactive behavior.
- Locations are one-based lines and columns in the supplied HTML. A missing part points to its expected parent. A duplicate ID can include a second location in `related`. Resolve each finding’s source path against the response’s `source` URL.
- Limit input to 64 KiB of UTF-8. The response includes the first 50 findings and sets `truncated` if more exist. A clean result applies only to the selected component and the supported static requirements.

### Run directly in Node without a server

After installing dependencies, run from the project root with Node.js 24.22+.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
import { accordion } from './src/components/accordion.ts'
import { validateComponent } from './src/validate.ts'

const html = readFileSync('test/fixtures/benefits.html', 'utf8')
console.log(validateComponent(accordion, html, 'document'))
JS
```

The standalone function returns the checks and diagnostics. The Worker adds upstream source paths and the pinned version.

## Documentation site

Run `pnpm docs:dev` for the local VitePress site. The [page generator](scripts/docs-pages.ts) reads the same registry as the Worker. Only pinned upstream examples are written to preview frames. The [playground](docs/.vitepress/theme/Playground.vue) uses the shared parser in the browser without sending or executing submitted markup.

- `pnpm docs:build` generates static files under `docs/.vitepress/dist`.
- `pnpm docs:preview` serves the most recent build locally.
- `pnpm docs:test` rebuilds and checks the site in Chrome, including all example frames, mobile layouts and local validation.

The documentation build is independent of the Worker deployment. Re-run the docs build after changing the pinned release or example catalog.

## Develop and verify

Use Node.js 24.22+ on the 24.x line and pnpm 12. Run `pnpm install --frozen-lockfile` once.

- `pnpm dev` runs the Worker locally at `http://127.0.0.1:8787/mcp` via `cf dev`.
- `pnpm build` generates the examples and Worker types, type-checks the project and builds the Worker.
- `pnpm test` starts a temporary local Worker using the Cloudflare Vite plugin. The official MCP client exercises all six tools. Installed Google Chrome tests the returned markup and keyboard behavior offline. Set `CHROME_CHANNEL` to another installed Playwright Chromium channel if needed.
- `pnpm deploy` publishes the current checkout to the configured Cloudflare Worker via `cf deploy`. Use the intended Cloudflare account.

The [Chrome tests](test/server.test.mjs) open and collapse all four banners with Enter. They check focus entering each dialog, Escape closing default and large dialogs, and forced-action dialogs staying open until an explicit choice. A second opener exercises focus restoration to the activating control. These tests run on the examples with pinned scripts. Static validation cannot establish keyboard or screen reader behavior on a consumer page.

To repeat the same test against the live deployment, run

```sh
MCP_URL=https://uswds-mcp.jbhutch01.workers.dev/mcp pnpm test
```
