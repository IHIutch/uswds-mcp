# USWDS MCP

USWDS MCP is an independent [Model Context Protocol](https://modelcontextprotocol.io/) server that helps coding agents build and review components from the [U.S. Web Design System](https://designsystem.digital.gov/).

An agent can look up examples rendered from USWDS templates, find Sass settings, and validate rendered HTML. The server returns manual checks for behavior such as keyboard navigation.

## Try it

Add `https://uswds-mcp.com/mcp` to your MCP client as a Streamable HTTP server. You can connect without an account or API key. Follow the [setup examples for Codex, Claude Code, and VS Code](https://uswds-mcp.com/guide#connect-your-client), then try this prompt.

> Show me a bordered USWDS accordion and explain how to let people open more than one section at a time.

The hosted validator receives the HTML you submit even if you [opt out of analytics](apps/mcp/docs/about.md#how-to-opt-out). For private markup, [run the server locally](apps/mcp/docs/guide.md#run-locally).

[Getting started](https://uswds-mcp.com/guide) · [Component coverage](https://uswds-mcp.com/coverage) · [Example workflows](https://uswds-mcp.com/workflows)

## Workspace

- [USWDS Design Data](packages/design-data/) owns the [Accordion declaration](packages/design-data/components/accordion.json), tokens, relationships, and [conformance reference](packages/design-data/docs/accordion.md). Its browser suite tests the pinned USWDS release.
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

Install Google Chrome and run `pnpm --filter uswds-design-data exec playwright install chromium` once for the headless conformance suite. The offline checks need no API keys.

| Command | Purpose |
| --- | --- |
| `pnpm generate` | Regenerate the tracked Design Data reference and the local MCP artifacts, including `apps/mcp/docs/public/design-data/accordion.json`. |
| `pnpm check` | Run the Design Data conformance checks, stock CSS verification and MCP suite. |
| `pnpm check:accordion-data` | Check the declaration, reference and browser behavior in the pinned USWDS release. |
| `pnpm check:mcp` | Generate and typecheck the server and run its tests. |
| `pnpm docs:test` | Build and verify the Worker, documentation and routes together. |
| `pnpm check:adobe` | Validate the dataset offline against the installed Adobe schemas. |

After a data change, run `pnpm generate`, review the generated reference and run `pnpm check`. Commit changes to the package, reference and affected consumers together.

### Cloudflare builds

`pnpm build` and `pnpm run deploy` target the MCP app. In Workers Builds, keep the install at the repository root and use `pnpm run deploy` for production. If an existing job invokes `cf deploy` directly, run it from `apps/mcp` or use `pnpm --filter uswds-mcp exec cf deploy` from the root, retaining any deployment flags. The app builds its docs during the Worker build. Keep local Worker bindings in `apps/mcp/.dev.vars`.

### PostHog MCP Analytics

Set `POSTHOG_PROJECT_TOKEN` to send tool calls and feedback to PostHog. Tracking starts in the tool handler, so calls that H3 rejects during input validation are missing from analytics. See [what gets recorded](apps/mcp/src/analytics.ts) and [how I use it](apps/mcp/docs/about.md).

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

### Offline MCP v2 evaluation

See the [47-audit coverage map and contribution workflow](apps/mcp/evals/audit-coverage.md)
for reviewed cases beyond the frozen pilot and the held-out split.

Run `pnpm eval:v2` from the workspace root. With `EVAL_MCP_URL` unset, it starts a
local test Worker with analytics disabled. The scripted agent needs no model
credentials and writes only a local report under `apps/mcp/.eval-results/v2/`.
It replays the [six decision lookups](apps/mcp/evals/decisions-v2.md) and reports
which facts each declaration supports. It also checks both declaration formats,
verifies the 30-minute Time picker default, then sends the invalid ID
`radio-buttons` and retries with `radio`. The negative probe extends the scripted client's allowed inputs for
that case only. A rejected call earns no retrieval credit. These checks measure
delivery and recovery, not model answer quality.

To check a running test server, use
`EVAL_MCP_URL=http://127.0.0.1:8787/mcp/v2 pnpm eval:v2`. This sends real
requests to that server. The report identifies it by origin and path only.

### Matched v2 trials

Run `pnpm eval:v2:pairs --case v2-time-picker --seed demo` for three pairs.
Omit `--case` to include `v2-radio-recovery`. These synthetic probes exercise
the runner. Their lookup expectations and scripted replies do not grade answer
quality. Each pair has a seeded order, a fresh TanStack thread, adapter and
cache key per attempt, the same short system prompt and no external docs or
other tools. Only B receives the local Worker's unmodified tool. A skipped
lookup in B still yields a trial.

The default is offline. For paid inference, export `OPENAI_API_KEY`, set
`EVAL_MODEL` to a dated OpenAI snapshot supporting low reasoning effort and
add `--live`. The runner checks both delivery probes before inference. Each
trial allows four model turns of up to 1,500 output tokens each, four tool
executions and 90 seconds. A single case allows up to 24 model requests and
36,000 output tokens per invocation. Input tokens depend on returned context.
The report records usage per turn, totals when available, and UTF-8 bytes of
tool results. Scripted tokens are estimates. A null value means unavailable.

Resume with `pnpm eval:v2:pairs --resume .eval-results/v2/pairs-<id>.json`
using the printed path relative to `apps/mcp`. Repeat `--live` for a live run.
Resume checks the saved build, environment, questions and schedule. It keeps
completed trials and task failures, including truncated answers. Infrastructure
errors halt the run. Interrupted attempts and infrastructure failures stay in
the history when their IDs are retried with a fresh budget. Run one writer per
report. A new run with the same seed and cases reproduces the order.

### Blind v2 decision review

Run `pnpm eval:v2:pairs --decisions --seed demo` to rehearse all six reviewed
questions offline. This uses scripted reference replies, so ties are expected.
Follow the [blind grading and replay instructions](apps/mcp/evals/decisions-v2.md)
to prepare a packet, compare saved answers and optionally upload to Langfuse.

### Langfuse experiments

The evaluation scripts read `.env.langfuse` from the workspace root or `apps/mcp` and write reports under `apps/mcp/.eval-results/`. Use `pnpm eval:cloud` to run synthetic agent prompts and compare traces and scores across runs in Langfuse. See the [eval baseline](apps/mcp/evals/baseline.md) for example results.
