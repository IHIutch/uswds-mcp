---
title: Accordion implementation contract
description: Explore USWDS accordion options, HTML requirements, panel behavior, and Sass settings. Download the machine-readable component declaration.
---

# Accordion implementation contract

This page describes the [extended Accordion JSON](/design-data/accordion.json) used for markup checks, interaction tests and Sass settings on `/mcp`.

[Explore Accordion’s attributes](/components/accordion) or open the [plain declaration](/design-data/components/accordion.json) returned by `get_component` on `/mcp/v2`. See [how the v1 markup names map to the visual declaration](/design-data#accordion-s-extended-file).

<!--@include: ./.vitepress/accordion.generated.md-->

## How to read the JSON

The top level follows Adobe’s [draft component schema](https://opensource.adobe.com/spectrum-design-data/spec/component-format/). Look under `$extensions["com.uswds-mcp"]` for USWDS-specific data. The extension has its own `formatVersion`. Its `version` identifies the USWDS release.

- `core.parts` defines markup checks. Each name corresponds to a part in `anatomy`.
- `core.variants` maps each option value to a class or attribute. For a presence attribute, omit it to turn the option off.
- `scenarios` records setup, input, expected open panels and focus. The `checks` and `mappings` reference sources in `evidence`.
- `activation` describes which panels are open before and after activating a trigger. Panel numbers start at 1 within each accordion.
- `core.settings` connects Sass defaults to parts. A `when` condition limits a setting to a particular option value. For five settings, `tokenPath` follows the USWDS keys to a primitive and `resolvedValue` gives its stock value. Icon position uses the `iconPosition` option.
- `core.examples` includes rendered HTML and paths to the source templates and fixtures.

Use [the MCP tools](/tools) to fetch an example or check rendered markup. Static checks cannot verify interaction or screen reader behavior.
