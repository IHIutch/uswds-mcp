# USWDS MCP

An independent reference for developers using coding agents with the U.S. Web Design System. The Worker serves 45 USWDS 3.14.0 examples across ten components, implementation review guidance and Sass settings over Streamable HTTP. It also checks rendered markup against the same component specifications.

[Private project](https://github.com/users/IHIutch/projects/10) · [MVP milestone](https://github.com/IHIutch/uswds-mcp/milestone/1) · [Roadmap and release checks](ROADMAP.md)

## Connect to the prototype

Use `https://uswds-mcp.com/mcp` as a Streamable HTTP endpoint in an MCP client. This public prototype requires no credentials. Reference tools accept IDs. The optional validator receives the HTML you supply. The endpoint is intended for MCP requests, not browser navigation.

```json
{
  "mcpServers": {
    "uswds": {
      "url": "https://uswds-mcp.com/mcp"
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
| `send_feedback` | `{"kind":"missing","topic":"component","component":"date-picker","impact":"blocked"}` |

## Agent feedback

The [feedback tool](docs/tools.md#send_feedback) records a structured report in one call. Agents can report missing capabilities and persistent server errors, including gaps where no existing tool fits. A client can require confirmation before executing a write. The MCP server does not prompt for approval. Unknown components and example IDs return a hint. Validation findings never automatically submit feedback.

The [Nuxt MCP Toolkit feedback flow](https://github.com/nuxt-modules/mcp-toolkit/blob/main/apps/docs/content/5.observability/9.feedback.md) inspired the categories, impact, once-per-task guidance and hints. Reports use fixed categories. The optional model ID is analytics metadata. A best-effort guard accepts 60 reports per minute per Worker isolate.

### PostHog MCP Analytics

Set the Worker binding `POSTHOG_PROJECT_TOKEN` to the project token and `POSTHOG_REGION` to `us` (default) or `eu` to match the project. Without a token, tool analytics are off and accepted reports go only to structured Worker logs. Local Worker tests disable analytics even when a project token is configured. Hosted smoke tests exercise live tools without submitting feedback.

The [PostHog custom dispatcher SDK](https://posthog.com/docs/mcp-analytics/installation/typescript#custom-dispatchers) emits one `$mcp_tool_call` per reference or validation handler invocation and one `$mcp_feedback` per accepted report. The Worker schedules delivery in the background. Review the MCP Analytics dashboard and filter events by `$mcp_feedback_type` or `$mcp_feedback_component`. Delivery is best effort. Requests rejected before a handler runs are excluded. Validation findings count as successful tool execution.

Like [Nuxt’s MCP server](https://github.com/nuxt/nuxt.com/blob/main/server/mcp/index.ts), the six read-only tools accept optional `context` for a short task summary. Every tool accepts optional `llm_model`. On MCP 2026-07-28, a model ID in Codex turn metadata takes precedence. On the earlier handshake-based protocol versions, h3-mcp can share metadata across calls in a batch, so we use only the model ID supplied with each tool call. Both fields are unverified. Cloudflare Workers Builds supplies `WORKERS_CI_COMMIT_SHA` at build time for PostHog’s server build field.

Use aggregate intent and feedback patterns to write sanitized, synthetic cases. Production calls never populate Langfuse automatically. Each event uses a fresh SDK-generated ID, so user counts and conversation paths are unreliable. See [data handling](docs/about.md).

## Component coverage

See the [validation coverage table](docs/coverage.md) for component IDs, example counts, automated checks and manual review steps. The [component specifications](src/components/) define the supported patterns.

Use `list_examples` for IDs. The generator renders [USWDS 3.14.0](https://github.com/uswds/uswds/tree/v3.14.0/packages) templates. Checkbox, Radio, Text Input and Button links use Twig arguments with a null JSON fixture path. Text Input extracts the single-line field from a paired input and textarea demo. Button variants inherit Storybook defaults. Breadcrumb demos use a normalized navigation label and placeholder destinations. See [USWDS notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md) when using assets.

**Prototype API change.** Accordion parts previously called `button` and `panel` are now `trigger` and `content`. Attribute definitions are structured objects. See the [component specification](src/components/README.md) for semantics and examples.

## Review evidence

`get_component_api` and `validate_component` distinguish the pinned `source` and `sources` paths from current USWDS links in `guidance`. Each finding’s `relatedGuidance` key selects the usage or accessibility section. Use `guidance.tests` for the official checklist. The steps in `review` and `manualChecks` describe expected behavior. They are not results from a browser or assistive technology session.

See the [Accordion and Modal review examples](docs/workflows.md).

## Review a PHP template or HTML snippet

Try this prompt in a project with an accordion.

> Use the USWDS MCP to review my accordion template. I render it twice on one page. Check the headings, button and panel relationships, initial state and whether two panels can stay open. Point to specific lines, suggest the smallest fix and tell me what still needs browser testing. Which Sass setting changes the button background?

The agent compares your source with `get_component_api` and `get_example` in its own workspace. This workflow sends only IDs. Keep template source and private content out of remote tool calls.

For example, a PHP loop with `aria-controls="panel-<?= $i ?>"` can look correct within one instance. If each instance restarts at zero, the second one will duplicate IDs. Use an instance prefix and a row key, and escape the identical value in both attributes. Likewise, `data-allow-multiple="false"` still enables multiple open panels. Omit the attribute to disable the behavior.

The [PHP fixture](test/fixtures/benefits.php) is a local adaptation. To refresh the [rendered HTML](test/fixtures/benefits.html) after edits, run `php test/fixtures/benefits.php > test/fixtures/benefits.html`. The browser test uses that snapshot so PHP is optional.

For the button background, `styling_guide` reports `$theme-accordion-button-background-color` and its pinned Sass default, `base-lightest`. The panel background uses a separate setting. Font family and icon position are listed as unsupported by this guide.

## Validate rendered HTML

**Calling the hosted `validate_component` sends markup to a public endpoint.** Use only shareable, sanitized HTML. The validator uses an inert HTML parser. It does not execute scripts or load resources. The validator does not intentionally log HTML or copy it into findings. [Cloudflare logs and traces](docs/about.md) can retain request metadata, including URLs. For private pages, use the local function below or connect your client to the local Worker.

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

The [documentation](https://uswds-mcp.com/) uses VitePress. Run `pnpm docs:dev` to edit the [server guide](docs/guide.md) locally. Worker builds regenerate the static site before packaging it. Only the generated files in `docs/.vitepress/dist` are served as static assets. The Worker handles `/mcp` and `/mcp/` directly.

- `pnpm docs:build` writes the static site to `docs/.vitepress/dist`.
- `pnpm docs:preview` serves that build locally.
- `pnpm docs:test` builds the Worker and verifies the packaged pages, metadata, sitemap, internal links, 404 behavior and MCP routes. It also checks the tool examples and coverage table against the MCP registry.

## Develop and verify

Use Node.js 24.22+ on the 24.x line and pnpm 12. Run `pnpm install --frozen-lockfile` once.

- `pnpm dev` runs the Worker locally at `http://127.0.0.1:8787/mcp` via `cf dev`.
- `pnpm build` generates the examples and Worker types, type-checks the project and builds the Worker and documentation.
- `pnpm test` starts a temporary local Worker using the Cloudflare Vite plugin. The official MCP client exercises all seven tools locally. Installed Google Chrome tests the returned markup and keyboard behavior offline. Set `CHROME_CHANNEL` to another installed Playwright Chromium channel if needed.
- `pnpm deploy` publishes the current checkout to the configured Cloudflare Worker via `cf deploy`. Use the intended Cloudflare account.

The [Chrome tests](test/server.test.mjs) open and collapse all four banners with Enter. They check focus entering each dialog, Escape closing default and large dialogs, and forced-action dialogs staying open until an explicit choice. A second opener exercises focus restoration to the activating control. These tests run on the examples with pinned scripts. Static validation cannot establish keyboard or screen reader behavior on a consumer page.

Run `pnpm check` before submitting a pull request to typecheck and run the offline test suite. No application secrets are required.

### GitHub deployments

Cloudflare Workers Builds runs `pnpm typecheck` before deploying. Pushes to `main`, including merged pull requests, publish the docs at `https://uswds-mcp.com/` and the server at `https://uswds-mcp.com/mcp`. Existing clients can continue to use `https://uswds-mcp.jbhutch01.workers.dev/mcp`.

Pushes to other branches in this repository update an isolated Worker Preview. Append `/mcp` to the branch preview URL to test it in an MCP client. Keep the production PostHog token out of the Previews Base configuration.

To repeat the same test against the live deployment, run

```sh
MCP_URL=https://uswds-mcp.com/mcp pnpm test
```

### Agent evaluations

Run `pnpm eval` when changing tool descriptions, schemas, instructions or coverage. It requires `OPENAI_API_KEY` in your environment and uses paid OpenAI API requests. The default model is `gpt-5.4-mini`. The [evaluation cases](evals/cases.mjs) contain synthetic input. TanStack AI sends the model the prompt, server instructions, tool definitions and any results it requests. Keep private markup out of these fixtures.

```sh
pnpm eval
EVAL_CASE=private-template pnpm eval
EVAL_MODEL=gpt-5.4-mini EVAL_MCP_URL=https://your-preview.example.com/mcp pnpm eval
```

By default the suite starts a temporary local Worker with analytics disabled. Set `EVAL_MCP_URL` only for a trusted test endpoint. A remote server can log calls. The runner shows the model the entire catalog but only executes explicitly allowlisted read-only tools. The report case simulates a successful acknowledgment. Unexpected feedback calls fail the case. No evaluation submits feedback.

Each case starts a fresh conversation with up to four model steps. Checks cover tool choice, required arguments, ordered calls, unnecessary calls and selected answer phrases. The accordion `validate` case also checks the validator’s missing `aria-controls` error and looks for a button targeting `help` in the answer. This deterministic check accepts markup and common prose fixes. It can miss unusual phrasing and does not assess every claim in the reply. `pnpm test` exercises the runner offline with scripted model responses and never requires a model key.

The [first baseline](evals/baseline.md) records a consent failure that was invisible in the final answer. Live runs save a timestamped JSON report under `.eval-results/` after each case. Review the failed prompts, calls and answers before changing a tool. Turn recurring feedback into a sanitized case, run it before and after the change with the same model, then repeat the full suite. A failed check exits nonzero. A provider error stops the run and leaves any completed cases in the report.

### Langfuse experiments

Use [Langfuse Cloud](https://langfuse.com/docs/evaluation/experiments/experiments-via-sdk) to compare runs of the same synthetic prompts. Set these variables in your shell or an ignored `.env.langfuse` in the repository root. Use the project key pair and base URL from **Project settings → API Keys**. Keep them out of the Worker and client configuration.

```dotenv
LANGFUSE_BASE_URL=https://us.cloud.langfuse.com
LANGFUSE_PUBLIC_KEY=<your-project-id>
LANGFUSE_SECRET_KEY=sk-lf-...
```

```sh
pnpm eval:sync
EVAL_CASE=validate pnpm eval:cloud
pnpm eval:cloud
```

To sync and then run a paid Cloud experiment in one step, run `pnpm eval:sync-and-run` from the checkout you want to publish. This updates the shared dataset before invoking OpenAI. Use `pnpm eval:cloud` alone to test against the current dataset without changing it. Neither operation runs on a schedule.

Sync creates the `uswds-mcp` dataset if needed and updates its managed items by stable ID. Edit [cases.mjs](evals/cases.mjs) and sync again to change prompts or expectations. Matching items are skipped. Unrelated items stay untouched. The runner rejects stale cases before calling the model and never runs arbitrary prompts added through the dashboard.

Cloud runs use the same paid OpenAI calls, read-only tool restrictions and local reports as `pnpm eval`. Langfuse receives the synthetic prompts, expected calls and answer patterns, attempted calls and arguments, final answers, failures, timing, token counts, model, endpoint origin and tool names. Each case gets a `case_passed` score. Cloud commands fail if Langfuse rejects any score or fails to acknowledge the batch. Acceptance is asynchronous. Check the linked experiment for the final traces and scores. No production conversations are collected.

### Rescore a saved report

Use the current call and answer checks on a previous run without calling OpenAI or the MCP. Replace the filename with a local report. The first command stays local. The second publishes a separate experiment to Langfuse, so review the report for sensitive data first.

```sh
pnpm eval:rescore .eval-results/2026-12-15T03-42-22.138Z.json
EVAL_CASE=validate pnpm eval:rescore .eval-results/2026-12-15T03-42-22.138Z.json --cloud
```

Rescoring requires the same case ID and prompt. Cloud publication also requires the original model and start timestamp. Use `EVAL_CASE` to isolate an unchanged case in an older report. The `calls_and_answer_passed` score covers only observable calls and answers. New accordion reports retain validator error rule IDs for rescoring. Older reports flag that evidence as unavailable and check only calls and answers. Rescoring cannot reconstruct execution errors or provider state. The original report and failures are preserved.
