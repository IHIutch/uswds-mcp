# Reviewing the six v2 decisions

Run `pnpm eval:v2` before inference. The local report includes a preflight row
for each question. A stale component, failed lookup or invalid delivery stops
replay. A missing or changed evidence field calls for inspection and leaves
a verified question eligible. The picker count and 00:01 outcome follow from
the stock loop, but the declaration does not state them directly. Empty field
maps record that gap. Recheck these maps when reviewing a new data release.

For a trial, use `replayDecisions(mcp, tasks)` with the v2 connection and the
selected entries from `decisions` in `decisions-v2.mjs`. Keep only eligible
rows. Send only `task.prompt` as the user message. Keep the keys, IDs, evidence,
preflight and all grading instructions outside the conversation.

Grade the anonymized answer with `gradeDecision(task, answer)`. The offline
check recognizes complete reviewed clauses separated by periods, exclamation marks, semicolons
or newlines. An explicit material error fails even alongside correct facts.
Unrecognized language goes to review. Treat missing facts in a review result
as unrecognized until a reviewer reads the answer. Exclude unresolved keys
from accuracy. Increment the prompt or rubric revision when changing either.

For human review, read the question, answer and matching rubric in
`rubrics-v2.mjs` before seeing the condition or calls. Mark each required
fact present, missing or contradicted and record the supporting words. Accept
equivalent wording, correct markup, 12-hour times and equivalent accessible
representations of all chart values. Apply the stated scope, including stock
breakpoints and desktop pagination. A justified refusal to invent an API is
correct when accompanied by both accessibility recommendations. Pass only
when every fact is present and there is no material error. Check additional
claims against the pinned sources. Record disputed claims and rationale for
adjudication instead of guessing.

Citations are optional. Accept each fact's independent reference or the listed
declaration fields when they actually support the claim. A component name
alone does not substantiate a fact. Stock paths refer to the installed 3.14.0
package under apps/mcp, browser checks to apps/mcp/test/server.test.mjs.
After grading, pass the saved runner calls as the third argument to report
selection, retrieval and supporting fields separately. These describe what
the agent received and cannot establish that it used the evidence.

## Review and rescore a saved decision run

Run from the workspace root. Paths are relative to `apps/mcp`. Substitute
the printed run path for RUN. Leave off `--live` for offline rehearsal.

```sh
pnpm eval:v2:pairs --decisions --seed demo
pnpm eval:v2:review prepare RUN
pnpm eval:v2:review score RUN --grades grades.json
```

Finish any resumes before preparing the packet. Give reviewers **only**
`RUN.packet.json`. It contains shuffled answers with random IDs. Verbatim
answers can contain clues about tool use. Keep the run, `RUN.private.json`
and reports private until grading finishes. The private file binds original
checks and IDs to the exact saved run. A changed run needs a fresh packet.
For scripted rehearsal only, omit `--grades` to use deterministic decisions.

Key grades by packet ID. Include every fact and quote the answer or explain
the omission. Use present, missing or contradicted. List additional material
false claims in errors and flag harmful accessibility advice. This example
shows one Pagination review.

```json
{
  "replace-with-packet-id": {
    "reviews": [{
      "claims": {
        "unknown": {"status": "present", "reason": "Next appears with no total"},
        "more": {"status": "present", "reason": "It appears with 24 pages"},
        "end": {"status": "missing", "reason": "No answer for 10 pages"}
      },
      "errors": [],
      "accessibility": false
    }]
  }
}
```

Append independent reviews to the array. For disputed grades add an
`adjudication` beside `reviews` with the same fields plus a written
`rationale` citing the reference. Retain the original reviews. Repeating
score writes a separate report when the inputs change. No model is called.
Optional `--series FILE` stores a JSON object with diagnostic, judge or
browser results separately. These never contribute to accuracy.

The report uses the last attempt per scheduled trial. An unfinished run,
missing answer, pending review or dispute leaves a pair incomplete. Unresolved
references exclude the pair. Task failures count as failures. Cases with no
complete eligible pair have null deltas and no weight. Average the remaining
case deltas equally. Inspect trial IDs, claim reviews, calls and unsupported
facts alongside the estimate. Selection and support cover B on these six
lookup-eligible tasks, including skips. If the saved declaration is lost,
a recorded retrieval still counts. Facts with unknown support appear under
`supportUnknown` and are omitted from the support denominator. Premise handling tracks the chart
guidance claim. Accessibility needs human review. Per-pass resources sum
both passing and failing trials within each condition and divide by passes.
Missing totals or zero passes yield null per pass. Context estimates use
four UTF-8 bytes per token. Monetary cost is null unless recorded as cost
per attempt. The runner currently records token usage only.

For optional Langfuse publication configure the existing Langfuse environment,
run `pnpm eval:v2:review sync`, then add `--upload` to score. Sync uses only
the versioned reviewed fixture list. Upload sends graded trial outputs,
including answers, evidence and review reasons, in separate experiments per
condition and repetition under `uswds-mcp-v2-decisions-v1`. The report hash
in the filename links the experiments. Use synthetic, shareable data only.
The local report is saved first. Stale fixtures, skipped items or rejected
scores fail the command. Earlier groups may already have been accepted.

## Source-only diagnostic

Run `pnpm eval:v2:grounding` for a scripted demonstration against the local
v2 Worker. The command prints the report path under
`apps/mcp/.eval-results/v2/grounding/`. Only add `--live` to request paid
inference with a dated `EVAL_MODEL` and `OPENAI_API_KEY`. Each question starts
a fresh conversation with only the public lookup. The six preflight lookups
finish before the first conversation. Keep this dataset out of paired
estimates and direct-declaration controls.

In the scripted example all six retrieve the intended ID and pass grounding
and citations. Five resolve the task. For Time picker, follow
`results[0].grade.callIndex` into that row's `calls`. The declaration gives
`options.step.default` and `options.step.description` for the 30-minute
interval and `options.maxTime.description` for the midnight exception.
The explicit limit earns justified abstention. The answer still fails
completeness. Follow `facts.day.reference` and `facts.minute.reference`
to the stock loop for the independently verified counts and last times.
Scripted replies use the rubric to demonstrate the format and say nothing
about model performance.

For review, compare each line in `answer` with its `grade.checks` entry
and cited fields on the actual call. The automatic check requires the
complete reviewed field set for a fact. Adjudicate partial field sets,
alternative citations, compound claims, paraphrases, contradictions and
other limits against the returned text. Record the claim, supporting paths,
verdict and rationale alongside the report. A limit is justified only for
facts the result cannot establish. Compare `preflight.unsupported` with
`grade.unsupported` and provisional `grade.overlooked` before attributing
a failure to the declaration or the agent. Exclude incomplete runs.
