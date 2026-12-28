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
