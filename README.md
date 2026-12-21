# USWDS MCP

USWDS MCP is an independent [Model Context Protocol](https://modelcontextprotocol.io/) server that helps coding agents build and review components from the [U.S. Web Design System](https://designsystem.digital.gov/).

An agent can look up examples rendered from USWDS templates, find Sass settings, and validate rendered HTML. The server returns manual checks for behavior such as keyboard navigation.

## Try it

Add `https://uswds-mcp.com/mcp` to your MCP client as a Streamable HTTP server. You can connect without an account or API key. Follow the [setup examples for Codex, Claude Code, and VS Code](https://uswds-mcp.com/guide#connect-your-client), then try this prompt.

> Show me a bordered USWDS accordion and explain how to let people open more than one section at a time.

The hosted validator receives the HTML you submit even if you [opt out of analytics](docs/about.md#how-to-opt-out). For private markup, [run the server locally](docs/guide.md#run-locally).

[Getting started](https://uswds-mcp.com/guide) · [Component coverage](https://uswds-mcp.com/coverage) · [Example workflows](https://uswds-mcp.com/workflows)

## Accordion design data

Use the [accordion declaration](vendor/uswds-design-data/components/accordion.json) independently of MCP. After installing dependencies, run `pnpm generate` to produce `docs/public/design-data/accordion.json`. It includes the options, HTML rules, interaction cases, Sass settings, and rendered examples for the pinned USWDS release. See the [format and verification notes](src/components/README.md#accordion-design-data).

## Contribute

Browse [open issues](https://github.com/IHIutch/uswds-mcp/issues) to find work. If you find a bug, open an issue with a minimal, sanitized example and describe what you expected to happen.

Clone the repository. Use Node.js 24.22+ (24.x) and pnpm 12 to start the server from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Connect your client to `http://127.0.0.1:8787/mcp`. For component changes, start with the [component specifications](src/components/README.md). For documentation changes, edit [docs/](docs/) and preview with `pnpm docs:dev`.

Add or update tests for behavior changes and run `pnpm check` before opening a pull request. The offline suite needs Google Chrome and runs without API keys.

### PostHog MCP Analytics

Set `POSTHOG_PROJECT_TOKEN` to send tool calls and feedback to PostHog. Tracking starts in the tool handler, so calls that H3 rejects during input validation are missing from analytics. See [what gets recorded](src/analytics.ts) and [how I use it](docs/about.md).

Each `$mcp_tool_call` that returns a feedback hint includes a `feedbackOpportunity` property. Use this PostHog SQL query to count those responses alongside submitted reports over the last seven days.

```sql
SELECT
    countIf(properties.feedbackOpportunity = 'coverage_list') AS coverage_views,
    countIf(properties.feedbackOpportunity = 'unknown_component') AS unknown_components,
    countIf(properties.feedbackOpportunity = 'unknown_example') AS unknown_examples,
    countIf(properties.feedbackOpportunity = 'unsupported_settings') AS partial_styling_views,
    countIf(event = '$mcp_feedback') AS reports
FROM events
WHERE event IN ('$mcp_tool_call', '$mcp_feedback')
  AND timestamp >= now() - INTERVAL 7 DAY
```

These counts measure calls. A coverage or styling view can be routine, and an unknown ID can be a typo. A report can also arrive without a tracked lookup, including when analytics are off. Use the counts as separate signals rather than a conversion rate.

### Langfuse experiments

Use `pnpm eval:cloud` to run synthetic agent prompts and compare traces and scores across runs in Langfuse. See the [eval baseline](evals/baseline.md) for example results.
