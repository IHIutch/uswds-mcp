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
| `pnpm eval:v2` | Check MCP v2 responses with Promptfoo against a temporary local Worker. |
| `pnpm eval:validation --replay FILE` | Regrade a saved set of HTML reviews offline. |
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

### MCP v2 response checks

Run `pnpm eval:v2` from the root. The [Promptfoo MCP provider](https://www.promptfoo.dev/docs/providers/mcp/) calls `get_component` directly over Streamable HTTP. The command starts and stops a local Worker in test mode, disables response caching and needs no model or API key.

The [suite](apps/mcp/evals/promptfoo/promptfooconfig.mjs) includes every component in Design Data and four invalid inputs. The [assertions](apps/mcp/evals/promptfoo/assertions.mjs) compare both response formats with the plain declaration, check guidance and examples from the [design data guide](apps/mcp/docs/design-data.md), and verify that invalid requests return tool errors. CI runs the suite on pull requests.

```sh
pnpm eval:v2 --filter-pattern '^button$'
pnpm eval:v2 -o .eval-results/v2.json
pnpm --filter uswds-mcp exec promptfoo view
```

The JSON report above goes to `apps/mcp/.eval-results/v2.json`. Promptfoo also saves runs locally for the viewer. Pass `--no-write` to skip that history. To test a running server, set `EVAL_MCP_V2_URL` to its full endpoint, including `/mcp/v2`. The suite compares its responses with your local checkout.

### Does MCP help agents validate existing HTML?

The [Accordion review suite](apps/mcp/evals/promptfoo/validation/cases.mjs) runs 12 synthetic cases with no tools, read-only v1 tools and the v2 lookup. Promptfoo scores markup validity, requested behavior and the agent's diagnosis separately. A correct finding needs the right type, line, explanation topic and a one-line repair that passes static checks and works in Chrome with stock USWDS. Extra findings fail the review. Topic and clarification checks use text patterns, so inspect the answers when interpreting failures.

The same HTML appears under different requirements. For example, an accordion with only the multiselectable class passes a single-open request. With a multiple-open request it has a behavior mismatch and valid markup. With no behavior request, the agent should leave it alone. When asked to confirm an unspecified expansion policy, it should ask which mode is required. A null behavior verdict means the requirement is unknown or broken panel references block the check.

`pnpm check:mcp` verifies the fixtures and runs scripted reviews without an API key. For a paid run, export `OPENAI_API_KEY` and run `pnpm eval:validation --live` from the root. This sends synthetic HTML, prompts and requested local tool results to OpenAI. The 36 conversations allow up to 108 requests total, each capped at 1,500 output tokens. The runner prints a private JSONL path relative to `apps/mcp`.

Run `pnpm eval:validation --live --explicit-v2` to add a separate diagnostic control (48 conversations total, up to 156 requests). The `v2-explicit` system prompt asks the agent to call `get_component` for Accordion before answering. It uses the same HTML, user request, tools and grading as optional `v2`. Replay and resume detect this control from the saved file.

Compare `accordionLookup` (successful Accordion lookups per review) and `passedAfterLookup` (correct reviews among those with a successful lookup). A skipped lookup can still earn a correct review. If the explicit instruction improves retrieval, investigate tool discovery. If reviews still fail after retrieval, inspect the returned guidance and how the agent interpreted it. Keep explicit runs separate when reporting unprompted tool use.

Use `pnpm eval:validation --replay FILE` to rescore those answers offline or `pnpm eval:validation --live --resume FILE` to finish a partial run on the same checkout. Both write a new file. Resuming may repeat a paid request. To measure a change to the MCP response, run a fresh comparison.

Saved runs from the [six-case pilot](apps/mcp/evals/promptfoo/validation/baseline.md) retain their original prompts and scoring on replay. Report those scores separately from the expanded suite.

### Do agents build better USWDS components with MCP?

The [implementation pilot](apps/mcp/evals/promptfoo/implementation/baseline.md) compares the same three HTML tasks with no tools, the read-only v1 tools and the v2 lookup. Promptfoo grades the generated fragments in Chrome with stock USWDS. The normal `pnpm check:mcp` suite exercises the grader and a scripted comparison without calling a model.

For a paid run, export `OPENAI_API_KEY` and run `pnpm eval:implementation --live`. This sends synthetic prompts, generated HTML and any requested tool results to OpenAI. The runner starts a local Worker and schedules 27 fresh conversations. Each allows up to four requests of 1,500 output tokens each. Input tokens depend on tool calls. A complete run needs at most 81 requests since the nine conversations without tools finish in one turn.

The runner prints a local JSONL path relative to `apps/mcp`. Keep these files private. Each contains the answers, tool traces, usage, timings and browser findings. Use `pnpm eval:implementation --replay FILE` to regrade a complete run offline, or `pnpm eval:implementation --live --resume FILE` to finish a partial run from the same checkout. Both write a new file. Resuming can incur charges for an interrupted conversation. A completed comparison reports model failures as data. Infrastructure errors stop the run.

### Langfuse experiments

The evaluation scripts read `.env.langfuse` from the workspace root or `apps/mcp` and write reports under `apps/mcp/.eval-results/`. Use `pnpm eval:cloud` to run synthetic agent prompts and compare traces and scores across runs in Langfuse. See the [eval baseline](apps/mcp/evals/baseline.md) for example results.
