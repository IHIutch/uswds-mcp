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
