# USWDS MCP

An independent, local reference for developers using coding agents with the U.S. Web Design System. The first slice runs locally over Streamable HTTP or stdio. It serves three accordion examples from USWDS 3.14.0. The remaining slices below are planned.

[Private project](https://github.com/users/IHIutch/projects/10) · [MVP milestone](https://github.com/IHIutch/uswds-mcp/milestone/1) · [Start with the first example](https://github.com/IHIutch/uswds-mcp/issues/1)

## Run locally

Use Node.js 22.12+ and pnpm 12. From the repository root, install and build once.

```sh
pnpm install --frozen-lockfile && pnpm build
```

For **Streamable HTTP**, run `pnpm start:http` and connect to `http://127.0.0.1:3000/mcp`. Set `PORT` to change the port. The listener binds only to loopback.

For **stdio**, launch with `node dist/stdio.js`. The server waits for MCP messages on stdin. In a client that accepts JSON configuration, replace the path with the absolute path to your build.

```json
{
  "mcpServers": {
    "uswds": {
      "command": "node",
      "args": ["/absolute/path/to/uswds-mcp/dist/stdio.js"]
    }
  }
}
```

Try asking “Give me a bordered USWDS accordion I can paste into a page.” The server supports these calls offline after the build.

| Tool | Example arguments |
| --- | --- |
| `list_components` | `{}` |
| `list_examples` | `{"component":"accordion"}` |
| `get_example` | `{"component":"accordion","exampleId":"bordered"}` |

Example IDs are `default`, `bordered` and `multiselectable`. The build renders [upstream Twig and fixtures](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-accordion/src) from the locked npm package. See [USWDS notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md) when using its assets.

Run `pnpm test` after building. The test suite exercises both transports with the official MCP client and uses installed Google Chrome offline to check markup and keyboard behavior. Set `CHROME_CHANNEL` to another installed Playwright Chromium channel if needed.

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
- **Thin server.** Define tools once with `h3-mcp`. The stdio adapter dispatches JSON-RPC requests to the same handler in process without opening a port. The official SDK is only a test dependency. Put the registry, settings and compiler behind module boundaries. Bundle the small snapshot for offline use. A separate service or monorepo can wait until another consumer needs it.
- **Build evidence.** Evaluate the existing WASM compiler against a pinned reference Sass build. Compare relevant declarations instead of whole minified files. Constrain compilation to bundled sources and supported structured settings. Keep user code and telemetry out of the workflow.

## MVP release check

Start a clean MCP client with the built package offline. Give the agent the prompt above without tool hints. Save a reproducible transcript, generated HTML, settings, CSS evidence and browser assertions. Require every check below in the same run.

- [ ] The returned source references resolve to the pinned release. The agent distinguishes official examples from its adaptations.
- [ ] Both panels stay open after keyboard activation. Controls resolve to unique panels and expanded state agrees with visibility.
- [ ] The invalid token produces an actionable diagnostic. The corrected override changes only the intended setting.
- [ ] The computed resting background agrees with compiled CSS. A failing build cannot appear successful through fallback styles.
- [ ] The agent states the build it checked and avoids claiming site-wide accessibility compliance or knowledge of an unseen consumer build.

## What comes next

[Modal](https://github.com/IHIutch/uswds-mcp/issues/5) can start after slice 2 if we want to test the anatomy model in parallel. [Consumer utility inspection](https://github.com/IHIutch/uswds-mcp/issues/6) follows the compiler. Both are outside the MVP.

Defer full catalog coverage, documentation search, framework adapters, page generation, hosting, public package publishing and broad markup audits. Revisit these after observing where an agent still needs developer intervention.

The interaction design draws on [Ark UI's discovery tools](https://github.com/chakra-ui/ark/tree/b3bdce611ce7b192399315d20b07d9c41d7b509b/packages/mcp) and [Chakra UI's theme tools](https://chakra-ui.com/docs/get-started/ai/mcp-server). This project is independent of GSA and the USWDS team.
