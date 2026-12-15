---
title: Privacy, data handling and validation limits
description: Learn how the docs and USWDS MCP server use analytics, what the server receives, and what a passing HTML validation result means for accessibility.
---

# Privacy policy and validation limits

Jonathan Hutchison maintains USWDS MCP independently. This policy covers the documentation and the hosted server at `uswds-mcp.com`. See the [terms of service](/terms) for how to use the server.

## Documentation analytics

The documentation uses [Fathom Analytics](https://usefathom.com/) to measure page views without cookies. Aggregate traffic statistics remain available for the life of the analytics account.

## What the server receives

The five reference tools take IDs or empty arguments. For private templates, ask the agent to [retrieve the requirements by ID](/workflows#review-a-private-template) and compare them locally.

`validate_component` sends the supplied HTML to the configured server. The hosted endpoint is public. Share only sanitized markup you have permission to send. For private HTML, [run the server locally](/guide#run-locally). Your coding client and model provider have their own data policies.

`send_feedback` records one report per accepted call. To review submissions first, configure your MCP client to confirm writes. The event includes the report categories and USWDS version, plus the component, tool, and impact when supplied. The report has no free-text field. Tool failures do not trigger feedback.

When configured, [PostHog MCP Analytics](https://posthog.com/docs/mcp-analytics) receives submitted feedback and automatic tool usage events. Usage includes tool name, known component ID, USWDS version and error status. Events can also include the deployment commit, the MCP client software name and version, the `User-Agent` and `X-Anthropic-Client` headers, and an unverified model ID from client metadata or the optional `llm_model` argument.

Tool diagnostics include attempted component and example IDs that pass format and credential checks, including IDs outside the catalog. Validation diagnostics include scope, markup size in UTF-8 bytes, component instance count, validation status, and finding rule codes. Failed tool calls can include a fixed reason such as `unknown_example`, `blank_markup`, or `markup_too_large`. Only use component and example IDs in those input fields.

The server can send the short `context` summary from a read-only call to PostHog. Omit it for sensitive work. The Worker drops summaries over 160 characters and filters for markup, credential terms, and long runs of digits. The SDK also filters free text. Filters can miss personal information. Keep names, source code, credentials, and the original prompt out of analytics fields.

Cloudflare provides Worker performance metrics. Legacy MCP clients can echo a session token to carry software name and version from the handshake. PostHog generates a fresh identifier per event. We exclude the session token, submitted HTML, rendered examples, full tool results and exception text from analytics. Without a PostHog token, submitted feedback goes to Worker logs and tool usage events are disabled.

## Retention and choices

The validator processes HTML in memory for the request. It does not intentionally log submitted HTML or copy it into findings. Cloudflare hosts the server and retains [Worker logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) and [traces](https://developers.cloudflare.com/workers/observability/traces/) for up to seven days to help diagnose errors. Request metadata can include URLs and query strings. Keep markup and private data out of URLs.

PostHog retains usage and feedback events for one year. I use those events to identify missing features, prioritize fixes and understand which tools people use. You can omit the optional analytics fields, decline feedback submissions or [run the server locally](/guide#run-locally) to keep requests off the hosted service.

## Support

If a tool is missing, [verify your connection](/guide#verify-the-connection) and check [component coverage](/coverage). For help, [open a GitHub issue](https://github.com/IHIutch/uswds-mcp/issues) with a sanitized example. For privacy or security concerns, use the contact email on [the maintainer's profile](https://github.com/IHIutch) instead of posting publicly.

## Validation

Submit the rendered HTML as it appears before USWDS JavaScript initializes. The validator parses up to 64 KiB per call and returns up to 50 findings. It does not run templates, execute scripts, or fetch assets.

Use `fragment` when a snippet may omit a label, trigger or reference target. Use `document` when all relevant markup is present. Check the returned `valid` field.

- `true` means the checked rules passed. Review any warnings.
- `false` means at least one rule failed. Use the finding's location and suggested fix to make a correction.
- `null` means the result is inconclusive. Include the missing context and check again.

A clean result cannot certify accessibility. Check focus, keyboard behavior, screen reader output and content on the actual page. See [validation coverage](/coverage) for the scope of each check.

## Sources and affiliation

The server uses a pinned USWDS release. Check the returned version against your project before applying recommendations. Source paths are relative to the returned source URL. See the [USWDS license and asset notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md).

USWDS MCP is independent of the USWDS team and the U.S. government. For design guidance, use the [official USWDS site](https://designsystem.digital.gov/).
