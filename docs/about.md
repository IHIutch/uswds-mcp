# About & privacy

USWDS MCP is an independent project. It is unaffiliated with the USWDS team and the U.S. government. Refer to the [official USWDS site](https://designsystem.digital.gov/) for design guidance and eligibility requirements.

## Sources

The server and this site share one component registry. Each component page links to the versioned upstream templates, scripts and styles behind the examples. The rules describe supported implementation patterns. They do not cover every valid HTML alternative.

Examples run in separate frames with local copies of USWDS assets. Card previews substitute a local illustration for a remote placeholder image. Copied HTML retains the original source URL. See the [USWDS license and asset notices](https://github.com/uswds/uswds/blob/v3.14.0/LICENSE.md).

## Validation

Choose one component per check. The parser examines rendered markup before USWDS JavaScript initializes. It does not execute PHP or browser scripts.

- **Passed** means no checked rule failed. Warnings may still need review.
- **Corrections needed** means a rule failed. Use the reported line and column to locate the problem.
- **More context needed** means the fragment may omit a required element or target. Retry with all relevant markup and document scope.

Checks accept up to 64 KiB and report at most 50 findings. A passing result cannot certify accessibility. Check keyboard behavior, focus, screen reader output and content in the actual page.

## Where your data goes

The playground parses your text in memory in this browser. The site does not send or save the text. The hosted `validate_component` tool sends HTML to a public Worker. Keep private code, credentials and personal data out of hosted tool requests. Your coding client may have its own data policies.
