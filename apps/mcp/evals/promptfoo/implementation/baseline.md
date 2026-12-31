# Does MCP improve generated USWDS markup?

On December 30, 2026, GPT-5.4 mini passed seven of nine browser trials with v2 available, six with v1 and five without MCP. The entire net gain over no MCP came from stacked tables. On the two components covered by both servers, v2 tied the baseline at four of six and v1 passed five of six.

| Task | No MCP | MCP v1 | MCP v2 | Trials with a v2 lookup |
| --- | ---: | ---: | ---: | ---: |
| Radio buttons | 3/3 | 3/3 | 3/3 | 0/3 |
| Bordered accordion | 1/3 | 2/3 | 1/3 | 0/3 |
| Stacked table | 1/3 | 1/3 | 3/3 | 2/3 |

## What changed

- **Table** was the only task where the model called v2. Both returned declarations explicitly said to match each cell’s `data-label` with its column heading. Both answers did so. In the corresponding repetitions, the other two conditions omitted labels on row headers. Stock CSS then failed to show “Office” at 479px. The first repetition passed in all three conditions, including a v2 skip. The v1 catalog lacks Table.
- **Accordion** exposed a discovery problem. The model never requested its v2 declaration. Twice it omitted `data-allow-multiple`, so opening Application closed Eligibility. One v1 answer included the USWDS `usa-accordion--multiselectable` class but omitted the required attribute for this behavior. One unaided answer hid content before JavaScript loaded and another lacked the border. The v2 declaration describes multiselectability but does not name the stock attribute.
- **Radio** was too easy to distinguish conditions. All nine answers passed label, grouping, exclusive selection and keyboard checks.

By repetition, v2 improved three answers over the baseline, regressed on one and tied on five. The two Accordion conditions passed different repetitions. No lookup occurred on either of those changed Accordion outcomes.

## Cost and tool use

| Condition | Model requests | MCP calls | Trials using tools | Tokens | Median generation | Estimated model cost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| No MCP | 9 | 0 | 0/9 | 2,417 | 1.56 s | $0.0073 |
| MCP v1 | 30 | 21 | 9/9 | 36,092 | 5.23 s | $0.0330 |
| MCP v2 | 11 | 2 | 2/9 | 9,128 | 1.56 s | $0.0113 |

Estimates use [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini) of $0.75 per million input tokens, $0.075 for cached input and $4.50 for output. Totals cover the 27 scored conversations. The provider reported 42,186 input tokens including 6,784 cached, and 5,451 output tokens. Generation timing includes tool calls and excludes browser checks. The large difference in tool use limits conclusions about relative efficiency.

## Procedure and limits

The [tasks](trials.mjs) and [trial runner](../trials.mjs) used gpt-5.4-mini-2026-03-17 with reasoning disabled, stock USWDS 3.14.0 at a80dc55, Promptfoo 0.128.0 and Chrome 159.0.8154.113. Each task ran three times per condition, rotating which condition went first. Only read-only tools were offered. Skipping them was allowed. Each conversation started fresh and had 90 seconds, up to three sequential tool calls and a final answer. The [grader](browser.mjs) used a new offline browser context per answer, with passive HTML only. It recorded USWDS classes absent from stock CSS separately from functional pass/fail.

The API rejected low reasoning effort with function tools during setup. One earlier unaided answer was discarded before running all conditions with reasoning disabled. A service overload interrupted the last trial. The runner reused the first 26 answers and completed the last one. We corrected a grader false positive for a passive figure wrapper, added a label-click check and replayed all 27 saved fragments. No answers were regenerated for grading.

This pilot measures optional tool access for one model on three specific tasks. Repeated prompts can produce identical answers. These are not 27 independent tasks. Browser checks cover selected behaviors and leave screen reader quality and broader accessibility for human review.

The next experiment should keep the same tasks and compare optional lookup with the same declaration supplied directly. For Accordion, also test a declaration that maps the setting to `data-allow-multiple`. This separates failure to discover the tool from missing implementation details. Include harder tasks covered by both servers before drawing conclusions about the data format.
