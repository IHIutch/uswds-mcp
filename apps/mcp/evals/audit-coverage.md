# From component audit to decision

Run from the workspace root after installing dependencies.

```sh
pnpm generate
pnpm --filter uswds-mcp exec node evals/audit-coverage.mjs > /tmp/uswds-coverage.json
pnpm --filter uswds-mcp exec node --test test/audit-coverage.test.mjs
```

The report starts a local v2 Worker, ignores remote endpoint settings and uses
no model. Its 47 rows link to the [#58](https://github.com/IHIutch/uswds-mcp/issues/58)
source reviews. Read each row's status, reason, cases and evidence links.
Join the separate lookup evidence by variant ID. Treat this file as an answer
key. Keep it out of model prompts and development examples.

Eight IDs have reviewed decisions and 39 await evidence. The six frozen
[baseline decisions](decisions-v2.md) and Character count are development
cases. Typography is held out. Both guidance entries support questions about
appropriate limits. Neither asks for a rendered widget. No row claims a
rendered test, a completed component audit or an agent pass. A covered row
means a reviewer can grade at least one decision. Only an actual answer can
earn answer credit. Generated code needs its own behavior test.

## Contribute a decision

1. Open the component's existing follow-up from the report. Record the
   versioned upstream source, reviewed variant and decisive observation there.
   Reproduce ambiguous behavior with stock USWDS. For a material unknown or
   inapplicable decision, add a third item to the audit tuple in
   [audit-coverage.mjs](audit-coverage.mjs), such as
   `{ status: 'unresolved', reason: 'Need a stock keyboard reproduction' }`.
   Leave it out of the scored groups. Keep additional unverified claims for
   covered IDs on their linked issue.
2. Follow the Character count or Typography example. Give each question a
   stable ID, natural prompt, prompt and rubric revisions, required facts,
   accepted equivalents, scope limit and a plausible forbidden answer.
   Cite the installed USWDS version, package path and line ranges. The
   offline check verifies each range against the installed file. For a
   browser check, map the citation in `browserChecks` to the test title in
   `test/server.test.mjs`. For site guidance, read the cited lines at the
   pinned commit and register the exact links in `reviewedGuidance`. The
   offline check rejects unknown citations. Reviewers verify the meaning of
   the evidence and any changes to the pinned sources.
   Map direct declaration support separately. Use empty fields
   for absent evidence and explicitly review changes to the expected gaps.
3. Record the observation and supported methods. Register the group in
   development or reserve it for held-out review before tuning. Put rewordings
   in the same group's variants with distinct IDs. All groups for a component
   share one split. Reuse the same `decisionId` across related components.
   The check also catches repeated prompts and matching sets of facts across
   splits. Either accepted wording can match each fact, regardless of case,
   spacing or fact order. Reviewers still need to identify paraphrases that
   use entirely new wording. Leave the six pilot rubrics and trial defaults
   frozen. The baseline test checks the six decision fixtures, including
   their prompts, targets and rubric revisions.
4. Rerun the commands above. Review unsupported facts, including the two
   known Time picker outcomes. Use only the selected split from
   `auditCoverage()` with `replayDecisions` and follow the
   [blind grading procedure](decisions-v2.md) for saved answers. The offline
   examples exercise the grader and do not measure model performance.
