---
title: Component validation coverage and manual checks
description: See which USWDS components the server validates, which markup errors it detects and what still needs browser or accessibility testing.
---

# Validation coverage

For design guidance and JSON downloads across the full USWDS inventory, browse the [component catalog](/components). This page covers the smaller set with HTML checks on `/mcp`.

Call `get_component` without arguments to see which version and component IDs your server supports. The checks below apply to USWDS 3.14.0. For design guidance, see the [official USWDS component documentation](https://designsystem.digital.gov/components/).

Run `validate_component` once per component ID. To check a card that contains links styled as buttons, run a check for `card` and another for `button`.

| Component ID | Examples | Static checks include | Still needs review |
| --- | ---: | --- | --- |
| `accordion` | 5 | One trigger per heading, paired with the following panel by ID | Keyboard behavior and synchronized state |
| `alert` | 9 | Body, text, heading elements and modifier placement | Announcement timing and urgency |
| `checkbox` | 2 | Input type, unique IDs, label references and tile placement | Group labels, order and interaction |
| `button` | 10 | Explicit native button type or nonempty link destination | Accessible names, activation and form intent |
| `breadcrumb` | 2 | Navigation label attribute, ordered list, ancestor links and final item's `aria-current="page"` | Label resolution, hierarchy, current styling and truncation |
| `card` | 3 | Container, header and media structure, heading elements and modifiers | Reading order, image alternatives and nested actions |
| `text-input` | 5 | Explicit label, unique ID, description IDs and error message association | Input type, hint content, announcements and disabled behavior |
| `radio` | 2 | Option labels, fieldset and legend, shared name and at most one initial selection | Form ownership, distinct submitted values and keyboard interaction |
| `banner` | 4 | Accordion wrapper, companion classes, button state and panel ID | Site eligibility, language, images and keyboard toggling |
| `modal` | 3 | Anchor destinations, button types, unique dialog and heading IDs, description references and dismissal controls | Focus behavior, Escape, action handlers and accessible names |

For the [accordion](/components/accordion), put each panel immediately after its heading. The validator flags triggers that share a target or point to the wrong panel. Include the entire accordion to check for panels with no trigger.

For `modal`, supply server-rendered HTML before USWDS moves attributes to its dialog wrapper. Include the opener alongside the dialog. The supported pattern uses a heading inside the dialog, one or more `data-open-modal` triggers and at least one `data-close-modal` action. Use an anchor with a nonempty `href` or a native button with `type="button"`. Multiple openers may control the same dialog. Programmatic-only dialogs and custom dismissal mechanisms are outside this pattern. Use `banner` to check the embedded banner accordion.

Use `text-input` and `radio` as the form component IDs. Text Input covers single-line fields with explicit USWDS labels. Radio assumes one question per fieldset and counts individual options. Include the surrounding fieldset and referenced labels or messages when checking fragments.

See [privacy and limitations](/about) for how to interpret incomplete checks.
