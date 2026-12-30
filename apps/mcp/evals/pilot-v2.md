# Does MCP v2 improve six USWDS decisions?

**Live collection complete. Blind human review pending.** On 2026-12-28 the local Worker
passed both delivery probes, including rejection and recovery. All six lookups
were eligible. The scripted rehearsal exercised 36 slots, packet preparation
and offline scoring.
The approved live run completed all 36 scheduled IDs exactly once across
18 pairs on 2026-12-28. No retries or missing answers. Provider usage totaled
39,587 tokens and summed trial time was 109.222 seconds. The runner did
not record billed dollars. All 36 answers entered the shuffled review packet.
**Zero graded pairs.** Benefits, harms and the effect estimate remain unknown.
Keep condition breakdowns and tool traces sealed until grades are final.

## Frozen inputs

The [empty runner checkpoint](pilot-v2.json) pins the questions, rubric hashes,
preflight, order, model, settings, tool and catalog digest. Use the
[reviewed keys and references](https://github.com/IHIutch/uswds-mcp/blob/292591d186d4a47237b544ab6e869cbc5a998018/apps/mcp/evals/rubrics-v2.mjs)
and [stock browser checks](https://github.com/IHIutch/uswds-mcp/blob/292591d186d4a47237b544ab6e869cbc5a998018/apps/mcp/test/server.test.mjs)
at the same build. Stock paths below are relative to @uswds/uswds 3.14.0 packages.

| Decision | Independent check | Live pairs graded |
| --- | --- | --- |
| Time picker | usa-time-picker/src/index.js lines 11–14, 104–113 and midnight browser check | 0/3 |
| Step indicator | usa-step-indicator template and stock styles, 639/640px | 0/3 |
| Table | usa-table stacked template and 479/480px browser check | 0/3 |
| Radio buttons | usa-radio/src/usa-radio.twig lines 1–26 and stock interaction checks | 0/3 |
| Data visualizations | [General guidance and Bar charts](https://designsystem.digital.gov/components/data-visualizations/), [pinned guidance](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/data-visualizations/data-visualizations.md#L64-L70) and [bar chart table](https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/data-visualizations/data-visualizations.md#L412-L442) | 0/3 |
| Pagination | usa-pagination/src/usa-pagination.twig lines 21–31 and desktop browser check | 0/3 |

The Time picker declaration states the 30-minute default and midnight exception.
The stock loop supplies two further facts. A maximum of 00:00 gives 48 choices
through 23:30. At 00:01 only midnight remains. Keep both in grading and mark
`day` and `minute` unsupported by direct declaration fields.

## Methods

[Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals)
compared documentation delivery strategies and checked whether agents invoked
skills. Here the intervention is voluntary access to the real get_component
tool (B) versus no tool (A). Both get only the question and “Answer concisely.”
Each repetition starts two fresh sessions in seeded random order. No external
documentation or other tools. Following the [method comparisons in #106](https://github.com/IHIutch/uswds-mcp/issues/106),
use Nuxt-style argument checks for selection and Adobe-style evidence checks
for support. Compare scores only under matched tasks, settings and grading.
These grades measure advice. Testing generated markup in a browser belongs to
[#119](https://github.com/IHIutch/uswds-mcp/issues/119).

For each case report A and B passes over complete eligible pairs, including B
skips. Average 100 × (B pass rate − A pass rate) equally across cases with data.
Show denominators, excluded references, incomplete pairs and reasons. Report
improved, regressed and tied counts, harmful advice and accessibility regressions.
One changed answer moves a full case by 33⅓ points. Six selected decisions
cannot establish a catalog-wide effect or justify a release gate.

## Budget and reproduction

Use Node 24.22.0, pnpm 12.18.0, TanStack AI 1.13.1 and OpenAI adapter 1.3.0.
Each trial allows 90 seconds, four calls and four turns of 1,500 output tokens
with low reasoning effort and storage disabled. One pass allows 144 requests
and 216,000 output tokens. At [standard snapshot rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini)
of $0.75 per million uncached input and $4.50 per million output, full output
costs $0.972. With 1,000 input tokens per request the total is $1.08, or
$2.052 at 10,000. These are scenarios. Repeated context varies and the runner
has no dollar cap. Obtain explicit approval before spending or retrying.

From this repository root, create an isolated local clone for the frozen build.
Keep the same shell. Run the offline commands first.

```sh
plan="$PWD/apps/mcp/evals/pilot-v2.json"
pilot=$(mktemp -d "$HOME/uswds-pilot-111.XXXXXXXX")
git clone --quiet --no-checkout . "$pilot"
cd "$pilot"
git checkout --detach 292591d186d4a47237b544ab6e869cbc5a998018
pnpm install --frozen-lockfile
unset EVAL_MCP_URL OPENAI_BASE_URL
pnpm eval:v2
pnpm eval:v2:pairs --decisions --seed uswds-111-v1
```

Only after approval, with OPENAI_API_KEY supplied privately, run once.
The runner rebuilds and compares the manifest before inference. Preserve this
private directory securely through review. Never overwrite an existing run.

```sh
umask 077
run=.eval-results/v2/pilot-111.json
export EVAL_MODEL=gpt-5.4-mini-2026-03-17
( set -C; cat "$plan" > "apps/mcp/$run" ) &&
  pnpm eval:v2:pairs --resume "$run" --live
```

On interruption retain every attempt. After fresh approval repeat only the
resume command. Reconcile all 36 scheduled IDs against the last attempts.
Task failures count as failures. Record infrastructure gaps separately.

## Blind review and publication

After all resumes run `pnpm eval:v2:review prepare "$run"`. Give humans only
the shuffled packet. Follow the [grade format](decisions-v2.md). Obtain an
independent second review for contested claims, retain both reviews and resolve
against the pinned sources with a written rationale before revealing traces.
Then run `pnpm eval:v2:review score "$run" --grades .eval-results/v2/grades.json`.
Paths are relative to apps/mcp. Keep keys, packets, grades and raw reports private.

Publish sanitized aggregate cards and pair outcomes alongside this plan.
Include B calls versus skips, first selection, recovery, successful retrieval,
median latency, provider tokens and tokens per pass. Account separately for
resources on incomplete and superseded attempts. Identify discovery failures
(skips or wrong targets), retrieval failures (rejections or missing results),
content gaps and reasoning errors despite sufficient evidence. Describe a
helpful or failed lookup if observed. Reserve separately approved direct
declaration trials for unresolved ambiguities and exclude them from the estimate.
