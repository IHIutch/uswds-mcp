# USWDS MCP

An independent reference for developers using coding agents with the U.S. Web Design System. The Worker serves 16 USWDS 3.14.0 examples across Accordion, Alert and Checkbox, implementation review guidance and Sass settings over Streamable HTTP. The next slice adds baseline checks for rendered HTML.

[Private project](https://github.com/users/IHIutch/projects/10) · [MVP milestone](https://github.com/IHIutch/uswds-mcp/milestone/1) · [Roadmap and release checks](ROADMAP.md)

## Connect to the prototype

Use `https://uswds-mcp.jbhutch01.workers.dev/mcp` as a Streamable HTTP endpoint in an MCP client. This public, read-only prototype requires no credentials. It serves bundled examples and accepts component and example IDs. The endpoint is intended for MCP requests, not browser navigation.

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

| Specification | Examples | What to look for |
| --- | ---: | --- |
| [Accordion](src/components/accordion.ts) | 5 | Repeated headings, trigger-to-content references and presence-based multiple mode |
| [Alert](src/components/alert.ts) | 9 | Optional title, status modifiers and contextual use of the alert role |
| [Checkbox](src/components/checkbox.ts) | 2 | Label-to-input references, native state and a tile modifier on the input |

Use `list_examples` for IDs. Examples come from [USWDS 3.14.0](https://github.com/uswds/uswds/tree/v3.14.0/packages). Checkbox stories use standalone Twig templates, so their JSON fixture path is null. See [USWDS notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md) when using assets.

**Prototype API change.** Accordion parts previously called `button` and `panel` are now `trigger` and `content`. Attribute definitions are structured objects. See the [component specification](src/components/README.md) for semantics and examples.

## Review a PHP template or HTML snippet

Try this prompt in a project with an accordion.

> Use the USWDS MCP to review my accordion template. I render it twice on one page. Check the headings, button and panel relationships, initial state and whether two panels can stay open. Point to specific lines, suggest the smallest fix and tell me what still needs browser testing. Which Sass setting changes the button background?

The agent compares your source with `get_component_api` and `get_example` in its own workspace. Send only IDs to the Worker. The tools provide reference material and do not parse, execute or certify your template.

For example, a PHP loop with `aria-controls="panel-<?= $i ?>"` can look correct within one instance. If each instance restarts at zero, the second one will duplicate IDs. Use an instance prefix and a row key, and escape the identical value in both attributes. Likewise, `data-allow-multiple="false"` still enables multiple open panels. Omit the attribute to disable the behavior.

The [PHP fixture](test/fixtures/benefits.php) is a local adaptation. To refresh the [rendered HTML](test/fixtures/benefits.html) after edits, run `php test/fixtures/benefits.php > test/fixtures/benefits.html`. The browser test uses that snapshot so PHP is optional.

For the button background, `styling_guide` reports `$theme-accordion-button-background-color` and its pinned Sass default, `base-lightest`. The panel background uses a separate setting. Font family and icon position are listed as unsupported by this guide.

## Develop and verify

Use Node.js 24.22+ on the 24.x line and pnpm 12. Run `pnpm install --frozen-lockfile` once.

- `pnpm dev` runs the Worker locally at `http://127.0.0.1:8787/mcp` via `cf dev`.
- `pnpm build` generates the examples and Worker types, type-checks the project and builds the Worker.
- `pnpm test` starts a temporary local Worker using the Cloudflare Vite plugin. The official MCP client exercises all five tools. Installed Google Chrome tests the returned markup and keyboard behavior offline. Set `CHROME_CHANNEL` to another installed Playwright Chromium channel if needed.
- `pnpm deploy` publishes the current checkout to the configured Cloudflare Worker via `cf deploy`. Use the intended Cloudflare account.

To repeat the same test against the live deployment, run

```sh
MCP_URL=https://uswds-mcp.jbhutch01.workers.dev/mcp pnpm test
```
