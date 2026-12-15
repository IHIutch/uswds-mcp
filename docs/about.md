---
title: Privacy, data handling and validation limits
description: Learn what the USWDS MCP server receives, how analytics and feedback work, and what a passing HTML validation result means for accessibility.
---

# Privacy and limitations

## What the server receives

The five reference tools take IDs or empty arguments. For private templates, ask the agent to [retrieve the requirements by ID](/workflows#review-a-private-template) and compare them locally.

`validate_component` sends the supplied HTML to the configured server. The hosted endpoint is public. Share only sanitized markup you have permission to send. For private HTML, [run the server locally](/guide#run-locally). Your coding client and model provider have their own data policies.

Calling `send_feedback` immediately records a structured report. If you want to review each submission first, configure your MCP client to confirm writes. The event contains the report categories, optional component, tool and impact, and the pinned USWDS version. The report has no free-text feedback field. The server does not automatically submit feedback when a tool fails.

When configured, [PostHog MCP Analytics](https://posthog.com/docs/mcp-analytics) receives submitted feedback and automatic tool usage events. Usage includes tool name, known component ID, USWDS version and error status. Events can also include the deployment commit and an unverified model ID from client metadata or the optional `llm_model` argument.

Read-only calls may include an agent-written `context` describing the task. This short summary can be sent to PostHog. Omit it for sensitive work. The Worker drops long or suspicious summaries, including markup, and the SDK scrubs free text. Filters cannot detect all personal information. Never include names, source, credentials or the original prompt in analytics fields.

Cloudflare provides Worker performance metrics. The SDK generates a fresh identifier per event. We exclude client identifiers, submitted HTML, raw tool payloads, results and exception text from analytics. Without a PostHog token, submitted feedback goes to Worker logs and tool usage events are disabled.

The Worker has [invocation logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) and [traces](https://developers.cloudflare.com/workers/observability/traces/) enabled. Cloudflare can retain request metadata, including URLs and query strings. Keep markup and private data out of URLs. The validator does not intentionally log submitted HTML or copy it into findings. This is not a zero-retention service.

## Validation

Supply rendered HTML before USWDS JavaScript initializes. The validator parses up to 64 KiB per call and returns at most 50 findings. It does not run template code, execute scripts or fetch assets.

Use `fragment` when a snippet may omit a label, trigger or reference target. Use `document` when all relevant markup is present. Check the returned `valid` field.

- `true` means the checked rules passed. Review any warnings.
- `false` means at least one rule failed. Use the finding's location and suggested fix to make a correction.
- `null` means the result is inconclusive. Include the missing context and check again.

A clean result cannot certify accessibility. Check focus, keyboard behavior, screen reader output and content on the actual page. See [validation coverage](/coverage) for the scope of each check.

## Sources and affiliation

The server uses a pinned USWDS release. Check the returned version against your project before applying recommendations. Source paths are relative to the returned source URL. See the [USWDS license and asset notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md).

USWDS MCP is independent of the USWDS team and the U.S. government. For design guidance, use the [official USWDS site](https://designsystem.digital.gov/).
