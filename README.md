# USWDS MCP

USWDS MCP is an independent [Model Context Protocol](https://modelcontextprotocol.io/) server that helps coding agents build and review components from the [U.S. Web Design System](https://designsystem.digital.gov/).

An agent can look up examples rendered from USWDS templates, find Sass settings, and validate rendered HTML. The server returns manual checks for behavior such as keyboard navigation.

## Try it

Add `https://uswds-mcp.com/mcp` to your MCP client as a Streamable HTTP server. You can connect without an account or API key. Follow the [setup examples for Codex, Claude Code, and VS Code](https://uswds-mcp.com/guide#connect-your-client), then try this prompt.

> Show me a bordered USWDS accordion and explain how to let people open more than one section at a time.

The hosted validator receives the HTML you submit even if you [opt out of analytics](apps/mcp/docs/about.md#how-to-opt-out). For private markup, [run the server locally](apps/mcp/docs/guide.md#run-locally).

[Getting started](https://uswds-mcp.com/guide) · [Component coverage](https://uswds-mcp.com/coverage) · [Example workflows](https://uswds-mcp.com/workflows)

## Workspace

- [USWDS Design Data](packages/design-data/) owns the component declarations, markup specifications, and static data checks.
- [USWDS MCP](apps/mcp/) owns the Worker, [documentation](apps/mcp/docs/), evaluations and component adapters. Its generator reads the local `uswds-design-data` package through workspace exports. Design Data can be used independently of the server.

The packages have separate versions and share a pnpm lockfile. Run the commands below from the repository root.

## Contribute

Browse [open issues](https://github.com/IHIutch/uswds-mcp/issues) to find work. If you find a bug, open an issue with a minimal, sanitized example and describe what you expected to happen.

Clone the repository and use Node.js 24.22+ (24.x) and pnpm 12.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Connect your client to `http://127.0.0.1:8787/mcp`. For component changes, start with the [component specifications](apps/mcp/src/components/README.md). For documentation changes, edit [docs/](apps/mcp/docs/) and preview with `pnpm docs:dev`.

The offline checks run in Node.js and need no browser or API keys.

| Command | Purpose |
| --- | --- |
| `pnpm generate` | Regenerate the local MCP catalog, component pages, and JSON downloads. |
| `pnpm check` | Run Design Data checks and the MCP suite over local HTTP. |
| `pnpm check:design-data` | Verify declarations and typecheck the markup specifications. |
| `pnpm check:mcp` | Generate and typecheck the server and run its tests. |
| `pnpm docs:test` | Build and verify the Worker, documentation and routes together. |
| `pnpm check:adobe` | Validate the dataset offline against the installed Adobe schemas. |

After a data change, run `pnpm generate`, review the catalog output, and run `pnpm check`.

### Cloudflare builds

`pnpm build` and `pnpm run deploy` target the MCP app. In Workers Builds, keep the install at the repository root and use `pnpm run deploy` for production. If an existing job invokes `cf deploy` directly, run it from `apps/mcp` or use `pnpm --filter uswds-mcp exec cf deploy` from the root, retaining any deployment flags. The app builds its docs during the Worker build. Keep local Worker bindings in `apps/mcp/.dev.vars`.

Connect to `/mcp` using the modern MCP protocol (2026-07-28).

### PostHog MCP Analytics

Set `POSTHOG_PROJECT_TOKEN` to send tool calls and feedback to PostHog. The PostHog SDK instruments individual MCP requests. Tool arguments and results are excluded from events. See [what gets recorded](apps/mcp/src/analytics.ts) and [how I use it](apps/mcp/docs/about.md).

Each `$mcp_tool_call` that returns a feedback hint includes a `feedbackOpportunity` property. Use this PostHog SQL query to count those responses alongside submitted reports over the last seven days.

```sql
SELECT
    countIf(properties.feedbackOpportunity = 'unsupported_validation') AS unsupported_validation_lookups,
    countIf(properties.feedbackOpportunity = 'unknown_component') AS unknown_components,
    countIf(properties.feedbackOpportunity = 'unknown_example') AS unknown_examples,
    countIf(properties.feedbackOpportunity = 'unsupported_settings') AS partial_styling_views,
    countIf(event = '$mcp_feedback') AS reports
FROM events
WHERE event IN ('$mcp_tool_call', '$mcp_feedback')
  AND timestamp >= now() - INTERVAL 7 DAY
```

These counts measure calls. A request can be exploratory, and an unknown ID can be a typo. A report can also arrive without a tracked lookup, including when analytics are off. Use the counts as separate signals rather than a conversion rate.

### Local evaluations

With `OPENAI_API_KEY` set, run `pnpm eval` to run synthetic agent prompts and save a JSON report in `apps/mcp/.eval-results/`. Set `EVAL_CASE=wait` to run one case. See the [eval baseline](apps/mcp/evals/baseline.md) for example results.

Run `pnpm eval:rescore .eval-results/<report.json>` from the workspace root to apply current grading rules to a saved report without calling the model. The report path is relative to `apps/mcp`, or you can pass an absolute path.

Run `pnpm eval:declarations` to check all component declarations and invalid requests over MCP with Promptfoo. It starts a local Worker by default. Set `EVAL_MCP_URL` to point it at another deployment with a read-only `get_component` tool.

Run `pnpm eval:validation --live` with `OPENAI_API_KEY` to compare static Accordion markup reviews with and without MCP lookup. Reports are written to `apps/mcp/.eval-results/`. Use `pnpm eval:validation --replay FILE` to score a report offline. Paths are relative to `apps/mcp`, or you can pass an absolute path.
