# USWDS MCP roadmap

> I render this component twice. Is each instance wired correctly? Show me the smallest fix and tell me what I still need to test.

The MVP should answer that question across ten components. A developer should also be able to start from a working example and trace each recommendation to USWDS evidence.

## Delivery order

| Slice | Outcome | Work |
| --- | --- | --- |
| 1 · Discover | Retrieve canonical examples with dependencies and source paths. | [#1](https://github.com/IHIutch/uswds-mcp/issues/1) · Live for ten components |
| 2 · Understand | Review anatomy, state, relationships and styling against the pinned release. | [#2](https://github.com/IHIutch/uswds-mcp/issues/2) · Live for ten components |
| 3 · Validate | Define shared requirements, then check rendered accordion HTML and explain corrections. | [#8 · Specifications](https://github.com/IHIutch/uswds-mcp/issues/8) → [#9 · Validator](https://github.com/IHIutch/uswds-mcp/issues/9) |
| 4 · Expand | Apply the same tools and fixture checks across ten components. | [#10 · Coverage](https://github.com/IHIutch/uswds-mcp/issues/10), including [#5 · Modal](https://github.com/IHIutch/uswds-mcp/issues/5) |
| 5 · Guide | Connect findings to official usage guidance and observable accessibility checks. | [#11](https://github.com/IHIutch/uswds-mcp/issues/11) · Begin with accordion and extend alongside coverage |

## What counts as coverage

The [coverage matrix](docs/coverage.md) tracks 45 pinned examples across all ten components. Track each in [#10](https://github.com/IHIutch/uswds-mcp/issues/10). Count a component when a developer can discover it, retrieve an upstream example, inspect its requirements, check rendered markup and verify a correction. Record unsupported variants and checks.

## MVP release checks

- [x] Each component has a pinned example, a valid variation, an intentionally broken fixture and a corrected fixture.
- [x] The reference and validator use the same source-backed requirements. Findings identify the rule, location, impact and smallest correction.
- [x] Repeated and nested instances resolve references in the right scope. Missing context stays explicit. A clean static result leaves keyboard, focus and assistive technology checks visible.
- [x] Template review remains available by ID alone. The validator accepts rendered HTML with explicit disclosure of what leaves the client. Never execute template code or fetch referenced assets.
- [x] Exercise the tools over Streamable HTTP and record [browser evidence for interactive behavior](README.md#develop-and-verify).

## Candidate verification

[Candidate 255d5e5](https://github.com/IHIutch/uswds-mcp/commit/255d5e5) passed the Worker build, documentation checks and 23 tests locally and against the hosted MCP. [Validation fixtures](scripts/check-validation.mjs) cover reused and swapped targets, incomplete fragments, multiple openers and template attribution. [Chrome checks](test/server.test.mjs) reproduce the broken accordion and modal behavior and verify the corrections. Assistive technology checks remain manual.

The deployed Worker version `01c470f9-cbff-4407-bd72-91dbe7834413` produced a matching invocation log and trace for a synthetic validation request. The HTML marker was absent from both sampled records. The request URL was recorded. See [privacy boundaries](docs/about.md) before sending markup.

## Evaluating agent behavior

Run the [tool selection suite](README.md#agent-evaluations) when changing the MCP catalog or instructions. Turn common agent mistakes into synthetic regression cases.

## Later

Keep `styling_guide` as a reference. Defer [theme validation and generation](https://github.com/IHIutch/uswds-mcp/issues/3), [Sass compilation](https://github.com/IHIutch/uswds-mcp/issues/4), [consumer utility inspection](https://github.com/IHIutch/uswds-mcp/issues/6) and [the controlled comparison of accordion review quality with and without MCP](https://github.com/IHIutch/uswds-mcp/issues/7). Framework adapters, page generation and project scaffolding remain outside the MVP.
