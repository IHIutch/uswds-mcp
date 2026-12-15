# Example prompts

These prompts assume you have [connected the server](/guide) as `uswds`.

## Start from an example

> Use the uswds server to find the bordered accordion example. Show me the HTML and setup steps. If I render it twice on one page, which IDs and references need to change?

Your agent can use `list_examples` to find the variant, then `get_example` to retrieve the markup and pinned source paths.

## Review a private template

> Call get_component_api for accordion with only the component ID. Compare the returned requirements to my PHP template locally. Keep the source and rendered HTML out of MCP calls. Flag likely ID collisions in loops, cite the relevant lines and explain what needs rendered output to verify.

This lets your agent review the template without sending it to the USWDS server. Check your coding client's own privacy settings before sharing private files with it.

## Check a shareable snippet

> Call validate_component for button with document scope on this sample only. Explain the finding, make the smallest correction for a button that should never submit a form, and check the corrected HTML again.

```html
<button class="usa-button">Show details</button>
```

Expect a missing `type` finding. Adding `type="button"` should clear it. Verify separately that activating the button reveals the intended details.

## Plan a browser check

> Use get_component_api for modal. Give me a keyboard test for a dialog with two openers. What should happen to focus after dismissal? How does data-force-action change the Escape test?

Run the test with both openers. Focus should return to the control that opened the dialog. [Validation coverage](/coverage) lists other checks that require a browser or page context.
