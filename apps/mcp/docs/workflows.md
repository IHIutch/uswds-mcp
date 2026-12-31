---
title: Example prompts for reviewing component markup
description: Try USWDS MCP prompts to review an accordion in a PHP template, validate button HTML, check modal behavior and report a missing capability.
---

# Example prompts

These prompts assume you have [connected the server](/guide) as `uswds`.

## Start from an example

> Use the uswds server to find the bordered accordion example. Show me the HTML and setup steps. If I render it twice on one page, which IDs and references need to change?

Your agent can call `get_component` with `component: "accordion"` and `exampleId: "bordered"` to retrieve the markup and source paths in one call.

## Review a private template

> Call get_component for accordion with the requirements view. Compare the returned requirements to my PHP template locally. Keep the source and rendered HTML out of MCP calls. Flag likely ID collisions in loops, cite the relevant lines and explain what needs rendered output to verify.

This lets your agent review the template without sending it to the USWDS server. Check your coding client's own privacy settings before sharing private files with it.

### Example accordion review

Suppose the first trigger has `aria-controls="food-0"` and a second accordion reuses the panel ID `food-0`.

The validator reports the duplicate as `accordion.parts.content.attributes.id.unique` and flags the ambiguous trigger reference. Use the related location to find the second panel. Give it a unique ID such as `housing-0`, update its trigger to match, and validate both accordions together.

In the browser, test each trigger with Enter and Space. Only its panel should toggle. Check that `aria-expanded` matches the panel's visibility and that a screen reader announces the new state.

If you only have a trigger and its target is outside the snippet, request the rendered panels before concluding that the ID is broken. See the [official accordion tests](https://designsystem.digital.gov/components/accordion/accessibility-tests/).

## Check a shareable snippet

> Call validate_component for button with document scope on this sample only. Explain the finding, make the smallest correction for a button that should never submit a form, and check the corrected HTML again.

```html
<button class="usa-button">Show details</button>
```

Expect a missing `type` finding. Adding `type="button"` should clear it. Verify separately that activating the button reveals the intended details.

## Review a modal

> Use get_component for modal with the requirements view. Give me a keyboard test for a dialog with two openers. What should happen to focus after dismissal? How does data-force-action change the Escape test?

Suppose a `data-open-modal` button has `aria-controls="confirm"` and the dialog has `id="review"`.

In fragment scope, a missing target yields an unknown result. Ask for the dialog and any other openers. If the complete document has no `confirm` target, the validator reports `modal.parts.trigger.attributes.aria-controls.references` as an error. If `review` is the intended dialog, change the opener to `aria-controls="review"` and check again.

Open the dialog from each trigger. Focus should enter the dialog and stay inside as you press Tab and Shift+Tab. Escape should close a standard dialog and return focus to the trigger you used. A forced-action dialog should stay open until you choose an action.

Use the [official modal tests](https://designsystem.digital.gov/components/modal/accessibility-tests/) to plan the remaining checks. Record what you actually tested separately from expected behavior.

## Report a missing capability

> Check whether the USWDS MCP can validate a Date Picker. If that component is missing, report the gap once with `send_feedback`.

If you could finish with another approach, use `worked_around`. Reserve `blocked` for work you could not finish. [See the feedback fields](/tools#send-feedback).
