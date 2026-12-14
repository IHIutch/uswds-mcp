# USWDS MCP

An independent reference for developers using coding agents with the U.S. Web Design System. The Worker serves three USWDS 3.14.0 accordion examples, implementation review guidance and Sass settings over Streamable HTTP. Theme validation and compilation are planned.

[Private project](https://github.com/users/IHIutch/projects/10) · [MVP milestone](https://github.com/IHIutch/uswds-mcp/milestone/1) · [Start with the first example](https://github.com/IHIutch/uswds-mcp/issues/1)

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

Example IDs are `default`, `bordered` and `multiselectable`. The build renders [upstream Twig and fixtures](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-accordion/src) from the locked npm package. See [USWDS notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md) when using its assets.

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

## The job

A developer maintaining a government site needs to adapt a component without guessing class names, copying stale examples or writing CSS that fights the theme. The agent should be able to show where its markup came from, which setting controls the requested change and what the compiler actually emitted.

> Build a bordered accordion for two benefits questions. Both answers should be able to stay open. Use our primary theme color for the buttons. I tried primary-999. Show me the correction and prove it works.

The accordion exercises markup, state, accessibility relationships, configuration and CSS in one small example. We can learn whether an agent can complete that job before investing in broad coverage.

## Four independently demonstrable slices

| Order | What the developer gets | Demo that closes the issue |
| --- | --- | --- |
| [1 · Retrieve](https://github.com/IHIutch/uswds-mcp/issues/1) | A working official example from a local MCP client | Pick the bordered example, paste it into the provided fixture and toggle it with the keyboard. |
| [2 · Understand](https://github.com/IHIutch/uswds-mcp/issues/2) | An explanation of behavior and styling tied to source | Combine bordered markup with multiple open panels. Identify the trigger background setting without inventing a DOM part. |
| [3 · Correct](https://github.com/IHIutch/uswds-mcp/issues/3) | A valid, minimal theme override | Reject an invented token, explain valid choices and generate a snippet using the semantic primary color. |
| [4 · Verify](https://github.com/IHIutch/uswds-mcp/issues/4) | Evidence of the change in the reference build | Compare the default and customized button backgrounds, then verify the computed style in the demo. |

Ship each slice through the shared MCP handler with its own fixture and test. After slice 1, check whether the agent can choose the right example without being told which tool to call. After slice 2, check whether it can combine the two behaviors unaided. A failure at either stage should drive improvements to the tool descriptions and data before adding breadth.

## Proposed tool contracts

All calls are read-only. Begin with a bundled USWDS 3.14.0 snapshot. Report the snapshot version, source paths and any coverage limits with the result. Reject unsupported versions and IDs explicitly. Keep lists brief and load detail on demand.

| Tool | Input | Result |
| --- | --- | --- |
| `list_components` | None | Supported component IDs and short descriptions, initially accordion only |
| `list_examples` | Component ID | Stable IDs and distinguishing behavior for each example |
| `get_example` | Component and example IDs | Rendered HTML, setup requirements, provenance and ID reuse guidance |
| `get_component_api` | Component ID | Parts, selectors, state transitions, attributes and relationships |
| `styling_guide` | Component ID | Supported settings, default values, token families and upstream references |
| `validate_theme` | Partial settings object | Field-level diagnostics with alternatives and a clear coverage boundary |
| `customize_theme` | Validated overrides | Deterministic, copyable Sass module configuration |
| `compile_theme` | Same structured overrides | Baseline and resulting declarations, selector, build identity and diagnostics |

Example input for the last three tools

```json
{
  "settings": {
    "$theme-accordion-button-background-color": "primary"
  }
}
```

A schema match only establishes that the input is supported. A successful compile establishes that Sass accepted it. Checking the relevant declaration establishes what the reference build emitted. None of these proves which CSS wins on a consuming site.

## Design decisions

- **Source of truth.** Pin the [USWDS release](https://github.com/uswds/uswds/tree/v3.14.0). Render official Twig fixtures at build time. Keep generated output reproducible and record the upstream revision, fixture and template. Preserve applicable notices. Treat combined examples as adaptations.
- **Component anatomy.** Review the existing Zag experiment against the pinned USWDS templates and JavaScript. Use the actual heading, button and controlled panel. Describe keyboard behavior and the CSS icon separately. Test unique IDs when an example is repeated.
- **One schema per setting.** Adapt the theme builder's Zod definitions into UI-independent code. Verify defaults and token choices against the pinned Sass. Use the same definitions for guidance, validation and generation. Keep form-only sentinel values out of MCP inputs.
- **Thin server.** Define tools once with `h3-mcp`. Local and deployed Workers expose the same HTTP handler at `/mcp`. The official SDK is only a test dependency. Put the registry, settings and compiler behind module boundaries. Bundle the small snapshot for offline use. A separate service or monorepo can wait until another consumer needs it.
- **Build evidence.** Evaluate the existing WASM compiler against a pinned reference Sass build. Compare relevant declarations instead of whole minified files. Constrain compilation to bundled sources and supported structured settings. Keep user code and telemetry out of the workflow.

## MVP release check

Connect a clean MCP client to the Worker endpoint. Give the agent the prompt above without tool hints. Save a reproducible transcript, generated HTML, settings, CSS evidence and browser assertions. Require every check below in the same run.

- [ ] The returned source references resolve to the pinned release. The agent distinguishes official examples from its adaptations.
- [ ] Both panels stay open after keyboard activation. Controls resolve to unique panels and expanded state agrees with visibility.
- [ ] The invalid token produces an actionable diagnostic. The corrected override changes only the intended setting.
- [ ] The computed resting background agrees with compiled CSS. A failing build cannot appear successful through fallback styles.
- [ ] The agent states the build it checked and avoids claiming site-wide accessibility compliance or knowledge of an unseen consumer build.

## What comes next

[Modal](https://github.com/IHIutch/uswds-mcp/issues/5) can start after slice 2 if we want to test the anatomy model in parallel. [Consumer utility inspection](https://github.com/IHIutch/uswds-mcp/issues/6) follows the compiler. Both are outside the MVP.

Defer full catalog coverage, documentation search, framework adapters, page generation, public package publishing and broad markup audits. Revisit these after observing where an agent still needs developer intervention.

The interaction design draws on [Ark UI's discovery tools](https://github.com/chakra-ui/ark/tree/b3bdce611ce7b192399315d20b07d9c41d7b509b/packages/mcp) and [Chakra UI's theme tools](https://chakra-ui.com/docs/get-started/ai/mcp-server). This project is independent of GSA and the USWDS team.
