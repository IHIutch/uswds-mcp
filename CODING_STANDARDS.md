# Reviewing Design Data

For each changed declaration, identify the affected options, parts, slots,
states and visibility conditions. Check parent and child relationships where
they affect the change. Cite the relevant Spectrum rule and use stock USWDS
to verify behavior. A Spectrum example alone does not establish a requirement.

For conditional parts, check both when the template emits the part and when
CSS or JavaScript shows it. Use a focused browser check if the source leaves
the result unclear. For example, Pagination can render a link that CSS hides.

Report which claims the evidence covers at the reviewed commit. Distinguish
rechecked fixes from newly examined behavior. Mark any unverified in-scope
claim explicitly. Matching MCP and download JSON establishes delivery only.

## Spectrum conventions in HTML bindings

Reuse Spectrum’s names, data shapes and meanings wherever they fit, including
inside `com.uswds-mcp.html`. Before adding a new convention, show a pinned
USWDS example that the existing vocabulary cannot express. Explain the gap
and cover the smallest shared schema change with a regression test.

Follow Spectrum’s [anatomy rules](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/anatomy-format.md#what-is-a-part).
Use `contains` for visual enclosure and `structure` for authored HTML nesting
and order. A wrapper alone does not justify an anatomy part.

Follow Spectrum’s [visual recipe convention](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-visuals.md#recipe-object)
for the [HTML root](GLOSSARY.md#structure-and-ownership). When present,
`root` must name a top-level anatomy part bound to an authored element.
[Checkbox](packages/design-data/components/checkbox.json) uses `"root": "container"`,
with its selector in `parts.container` and its children in `structure.container`.
