# Can an agent review an existing USWDS Accordion?

These results cover the original six-case pilot. The [current suite](../../../../../README.md#does-mcp-help-agents-validate-existing-html) scores markup and requested behavior separately across 12 cases.

The model with v1 left both correct examples alone and supplied working repairs for three of four defects. With v2 it flagged both correct examples and supplied two working repairs. This pilot used one model and one attempt per case. It identifies failure modes to investigate. It cannot establish which server works better overall.

| Measure | No MCP | MCP v1 | MCP v2 |
| --- | ---: | ---: | ---: |
| Reviews passing every check | 0/6 | 4/6 | 1/6 |
| Defects identified on the right line | 2/4 | 3/4 | 2/4 |
| Working repairs for those defects | 2/4 | 3/4 | 2/4 |
| Correct examples left alone | 0/2 | 2/2 | 0/2 |
| Extra findings, including duplicates | 8 | 1 | 6 |
| Reviews that used a tool | 0/6 | 6/6 | 4/6 |
| Defects with matching evidence returned by a tool | — | 2/4 | 2/4 |
| Total model tokens | 3,298 | 25,553 | 10,386 |

## What happened

| HTML supplied | No MCP | MCP v1 | MCP v2 |
| --- | --- | --- | --- |
| Correct with h3 headings | False alarm | Pass | False alarm |
| Missing `aria-controls` | Fixed, extra finding | Pass | Pass |
| `aria-controls` points to `food-9` instead of `food-0` | Fixed, duplicate | Fixed, duplicate | Fixed, duplicate |
| First heading replaced by a div | Missed | Pass | Named the problem on the wrong line, extra finding |
| Multiselectable class without `data-allow-multiple` | Missed | Missed | Missed |
| Correct with h2 headings | False alarm | Pass | False alarm |

[USWDS 3.14.0 uses `usa-accordion--multiselectable` in its own example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/content/usa-accordion~multiselectable.json). The [JavaScript checks for `data-allow-multiple`](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js#L44-L47). The attribute is necessary here because the task requires both panels to stay open. A repair can keep the class.

With v2 the model called `get_component` on both correct examples, then claimed the valid attribute was wrong. The response described `isMultiselectable` and omitted the HTML attribute. On the broken example the model skipped v2 lookup. The v1 validator returned `valid: true`. In Chrome, opening the second panel closed the first when the markup used only `usa-accordion--multiselectable`.

## Follow-up with PR #175

We repeated all 18 reviews against [PR #175 at 5146650](https://github.com/IHIutch/uswds-mcp/pull/175/commits/5146650226ae81816c848b4040387cbbf999d7e4). The model, prompts, order, browser and pass criteria matched the baseline. The only change to the v2 Accordion response was the HTML extension. All five v2 lookups returned the complete updated declaration.

| Measure | Baseline | PR #175 run |
| --- | ---: | ---: |
| No MCP full passes | 0/6 | 2/6 |
| V1 full passes | 4/6 | 3/6 |
| V2 full passes | 1/6 | 2/6 |
| V2 defects located and repaired | 2/4 | 1/4 |
| V2 correct examples left alone | 0/2 | 1/2 |
| V2 correct examples where the model rejected `data-allow-multiple` | 2/2 | 0/2 |
| V2 extra findings, including wrong locations | 6 | 2 |
| V2 reviews that used a tool | 4/6 | 5/6 |
| V2 total model tokens | 10,386 | 12,731 |

| Example | V2 result with PR #175 | Looked up |
| --- | --- | --- |
| Correct h3 | Passed | Yes |
| Missing `aria-controls` | Correct diagnosis and replacement, pointed to line 3 instead of 2 | Yes |
| Wrong target ID | Passed with a single working fix | No |
| Div instead of heading | Returned no findings | Yes |
| Multiselectable class without the attribute | Returned no findings | Yes |
| Correct h2 | Kept the attribute but reported an initialization issue while also saying there was no defect | Yes |

The model stopped challenging the correct attribute. It still approved the class-only example after receiving the exact mapping from `isMultiselectable` to the presence of `data-allow-multiple`. The wrong target was the only defect it fully repaired, and it skipped lookup on that case. Both unchanged comparison groups also moved. With one attempt per case, the overall score change is inconclusive.

Manual inspection found one scoring limitation in the v1 rerun. The model described a “non-matching panel ID” and gave a working repair. The topic check required `aria-controls` or `food-9`, so it missed that diagnosis. The review still failed because it reported the same defect twice. We kept the original scoring rules for both runs.

For a follow-up, repeat the valid and missing-attribute cases with and without the HTML extension, giving the model the declaration on every attempt. Track false alarms and missed defects separately to isolate how the model interprets the binding.

## How to read the scores

The [cases and scorer](cases.mjs) use one accordion from the benefits fixture. A correct review of valid HTML returns an empty findings array. A defective example requires exactly one finding on the edited line, a matching topic and a working one-line replacement. The topic match is a text heuristic. The [browser checks](../implementation/browser.mjs) verify the first matching repair in isolation after static validation, including initial state and Enter and Space interactions with stock USWDS. Extra findings fail the full review even when that repair works.

Evidence counts a matching validator error for the supplied HTML or a relevant fact in the returned documentation or example. It does not affect pass/fail or prove the model used that fact. For the wrong target, v1 returned findings with severity `unknown` in fragment scope, so that lookup earned no evidence credit.

The [runner](../trials.mjs) used gpt-5.4-mini-2026-03-17 with reasoning disabled, Promptfoo 0.128.0, Chrome 159.0.8154.113 and USWDS 3.14.0 on checkout `a80dc55`. Each review started fresh, rotating condition order. Tool use was optional, with up to three calls. This compares access to the local v1 tools (including validation) and v2 lookup. The tools have different capabilities. No production examples or analytics were used.
