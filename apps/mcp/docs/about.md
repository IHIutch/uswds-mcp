---
title: Privacy, data handling and validation limits
description: Learn what the hosted USWDS MCP server collects, how to opt out of analytics, and what a passing HTML validation result means for accessibility.
---

# Privacy policy and validation limits

USWDS MCP is a free, open-source personal project. You can [review the analytics code](https://github.com/IHIutch/uswds-mcp/blob/main/apps/mcp/src/analytics.ts) or read the [terms of service](/terms).

## What I collect

I use PostHog to see which tools people use and where they get stuck. It keeps tool names, outcomes, finding rule IDs and feedback for one year. Calls can include a recognized component ID, client details, and a session ID that groups related calls. PostHog does not receive tool arguments or results, including submitted HTML. Model IDs, task summaries, resource URIs, and input-response data are excluded.

Cloudflare keeps server logs and traces for up to seven days.

## How to opt out

Connect to `https://uswds-mcp.com/mcp?analytics=off` to skip automatic PostHog tracking. Use `https://uswds-mcp.com/mcp/v2?analytics=off` for the design data endpoint. You can still submit feedback with `send_feedback` on `/mcp`.

For private HTML, [run the server locally](/guide#run-locally) or [review your template locally](/workflows#review-a-private-template).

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
