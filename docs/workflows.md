---
title: Example prompts for reviewing component markup
description: Try USWDS MCP prompts to review an accordion in a PHP template, validate button HTML, check modal behavior and report a missing capability.
---

# Example prompts

These prompts assume you have [connected the server](/guide) as `uswds`.

## Start from an example

> Use the uswds server to find the bordered accordion example. Show me the HTML and setup steps. If I render it twice on one page, which IDs and references need to change?

Your agent can use `list_examples` to find the variant, then `get_example` to retrieve the markup and pinned source paths.

## Review a private template

> Call get_component_api for accordion with only the component ID. Compare the returned requirements to my PHP template locally. Keep the source and rendered HTML out of MCP calls. Flag likely ID collisions in loops, cite the relevant lines and explain what needs rendered output to verify.

This lets your agent review the template without sending it to the USWDS server. Check your coding client's own privacy settings before sharing private files with it.

### Example accordion review

Suppose the first trigger has `aria-controls="food-0"` and a second accordion reuses the panel ID `food-0`.

- **Observed** — Two panels share an ID. The validator reports `accordion.parts.content.attributes.id.unique` and the ambiguous trigger reference. Use the related location to find the duplicate.
- **Correction** — Give the second panel a distinct ID such as `housing-0` and update its trigger to match. Validate both accordions together.
- **Still to test** — With the scripts loaded, press Enter and Space. Only the intended panel should toggle, with visibility and `aria-expanded` in sync. Check the announced state with a screen reader.

If you only have a trigger and its target is outside the snippet, request the rendered panels before concluding that the ID is broken. See the [official accordion tests](https://designsystem.digital.gov/components/accordion/accessibility-tests/).

## Check a shareable snippet

> Call validate_component for button with document scope on this sample only. Explain the finding, make the smallest correction for a button that should never submit a form, and check the corrected HTML again.

```html
<button class="usa-button">Show details</button>
```

Expect a missing `type` finding. Adding `type="button"` should clear it. Verify separately that activating the button reveals the intended details.

## Review a modal

> Use get_component_api for modal. Give me a keyboard test for a dialog with two openers. What should happen to focus after dismissal? How does data-force-action change the Escape test?

Suppose a `data-open-modal` button has `aria-controls="confirm"` and the dialog has `id="review"`.

- **Unknown** — If the snippet omits the target, the reference is unresolved in fragment scope. Ask for the dialog and any other openers.
- **Error** — If the complete document has no `confirm` target, `modal.parts.trigger.attributes.aria-controls.references` identifies the broken reference. If the intended dialog is `review`, change the opener to `aria-controls="review"` and check again.
- **Still to test** — Open the dialog from each trigger. Focus should enter the dialog and stay inside as you press Tab and Shift+Tab. Escape should close a standard dialog and restore focus to the activating trigger. A forced-action dialog should stay open until you choose an action.

Use the [official modal tests](https://designsystem.digital.gov/components/modal/accessibility-tests/) to plan the remaining checks. Record what you actually tested separately from expected behavior.

## Report a missing capability

> Check whether the USWDS MCP can validate a Date Picker. If that component is missing, report the gap once with `send_feedback`.

If you could finish with another approach, use `worked_around`. Reserve `blocked` for work you could not finish. [See the feedback fields](/tools#send-feedback).
