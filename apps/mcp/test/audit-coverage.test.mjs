import assert from 'node:assert/strict'
import test from 'node:test'
import { decisions, gradeDecision, replayDecisions } from '../evals/decisions-v2.mjs'
import { decisionFixtures, digest } from '../evals/fixtures-v2.mjs'
import { connect } from '../evals/runner.mjs'
import { auditCoverage, audits, groups } from '../evals/audit-coverage.mjs'

test('reviewed decisions reconcile to the 47 audits without extending the pilot', () => {
  const { rows, development, heldOut } = auditCoverage()
  assert.equal(rows.length, 47)
  assert.equal(rows.filter(row => row.status === 'pending evidence').length, 39)
  assert.deepEqual(rows.filter(row => row.status === 'covered').map(row => row.issue).sort(),
    [66, 70, 88, 91, 97, 99, 102, 104].sort())
  // Frozen pilot #111 at 292591d, including prompts, targets and rubric revisions.
  assert.equal(digest(decisionFixtures), '2ba5aa10964de4aa713ee500a1fb688fbc2ff6cd022d9d5c50446bae6a339123')
  assert.deepEqual(development.slice(0, 6), decisions)
  assert.equal(decisions.length, 6)
  assert.equal(development[6].component, 'character-count')
  assert.deepEqual(heldOut.map(task => task.component), ['typography'])
})

test('offline review rejects incomplete audit mappings and invalid dataset membership', () => {
  assert.throws(() => auditCoverage(audits.slice(1)), /catalog/)
  assert.throws(() => auditCoverage([...audits, audits[0]]), /catalog/)
  assert.throws(() => auditCoverage([['accordion', 60], ...audits.slice(1)]), /issue/)
  assert.throws(() => auditCoverage([['accordion', 60], ['alert', 59], ...audits.slice(2)]), /issue/)
  const first = groups[0]
  const task = first.variants[0]
  const change = overrides => auditCoverage(audits, [{ ...first, ...overrides }, ...groups.slice(1)])
  assert.throws(() => change({ split: 'test' }), /split/)
  assert.throws(() => change({ methods: [] }), /methods/)
  assert.throws(() => change({ variants: [task, task] }), /duplicate/)
  assert.throws(() => change({ variants: [{ ...task, unresolved: ['count'] }] }), /unresolved/)
  assert.throws(() => change({ variants: [{ ...task, component: 'unknown' }] }), /component/)
  const stale = { ...task.facts.step, reference: '@uswds/uswds@3.13.0/packages/old.js' }
  assert.throws(() => change({ variants: [{ ...task, facts: { step: stale } }] }), /reference/)
  const pastEnd = { ...task.facts.step, reference: task.facts.step.reference.replace('104-113', '104-9999') }
  assert.throws(() => change({ variants: [{ ...task, facts: { step: pastEnd } }] }), /reference/)
  const variant = { ...task, id: 'another-id', prompt: 'How many choices for a midnight maximum?' }
  assert.equal(change({ variants: [task, variant] }).development[1], variant)
  assert.throws(() => auditCoverage(audits, [...groups, { ...first, split: 'heldOut', variants: [variant] }]), /split/)
})

test('only reviewed browser checks and pinned guidance ranges count as evidence', () => {
  const { rows } = auditCoverage()
  const sources = component => rows.find(row => row.component === component).cases[0].sources
  for (const component of ['step-indicator', 'table', 'pagination']) {
    assert.ok(sources(component).some(link => /^test\/server\.test\.mjs#L\d+$/.test(link)), component)
  }
  assert.ok(sources('data-visualizations').some(link => link.endsWith('#L412-L442')))
  const held = groups.find(group => group.split === 'heldOut')
  const [task] = held.variants
  const { target } = task.facts
  const review = reference => {
    const facts = { ...task.facts, target: { ...target, reference } }
    return auditCoverage(audits, [{ ...held, variants: [{ ...task, facts }] }])
  }
  for (const source of [
    'server.test.mjs (bogus)',
    target.reference.replace('typography/typography.md', 'missing/missing.md'),
    target.reference.replace('#L48-L54', '#L54-L48'),
    target.reference.replace('#L48-L54', '#L48-L9999'),
  ]) {
    assert.throws(() => review(source), /reference/, source)
  }
})

test('a related component cannot leak a held-out decision into development', () => {
  const held = groups.at(-1)
  const prose = { ...held.variants[0], component: 'prose', id: 'prose-measure' }
  const copy = { ...held, variants: [prose], split: 'development' }
  assert.throws(() => auditCoverage(audits, [...groups, copy]), /split/)
  assert.throws(() => auditCoverage(audits, [...groups, { ...copy, decisionId: 'another-key' }]), /split/)
  const variant = { ...prose, prompt: 'What is a good line length for a long article?' }
  const paraphrase = { ...variant, facts: { ...variant.facts, target: {
    ...variant.facts.target, required: 'Aim for roughly 66 characters per line',
  } } }
  const swapped = structuredClone(variant)
  for (const fact of Object.values(swapped.facts)) {
    const { required, equivalent } = fact
    fact.required = '  ' + equivalent.toUpperCase() + '  '
    fact.equivalent = required
  }
  for (const task of [variant, paraphrase, swapped]) {
    const renamed = { ...copy, decisionId: 'another-key', variants: [task] }
    assert.throws(() => auditCoverage(audits, [...groups, renamed]), /split/)
    assert.throws(() => auditCoverage(audits, [renamed, ...groups]), /split/)
  }
  const related = { ...copy, split: 'heldOut', variants: [swapped] }
  assert.equal(auditCoverage(audits, [...groups, related]).heldOut.at(-1), swapped)
})

test('unverified findings keep their audit follow-up and stay outside both datasets', () => {
  const gap = { status: 'unresolved', reason: 'Awaiting a keyboard reproduction' }
  const { rows, development, heldOut } = auditCoverage([['accordion', 59, gap], ...audits.slice(1)])
  assert.equal(rows[0].reason, gap.reason)
  assert.equal(rows[0].status, gap.status)
  assert.equal(rows[0].followUp, 'https://github.com/IHIutch/uswds-mcp/issues/59')
  assert.ok([...development, ...heldOut].every(task => task.component !== 'accordion'))
})

test('local v2 replay separates declaration gaps from correct and misleading answers', async t => {
  const { development, heldOut } = auditCoverage()
  const tasks = [...development, ...heldOut]
  const mcp = await connect(undefined, 'v2')
  t.after(mcp.close)
  const results = await replayDecisions(mcp, tasks)
  assert.deepEqual(results.filter(row => row.unsupported.length).map(row => [row.component, row.unsupported]),
    [['time-picker', ['day', 'minute']]])
  for (const task of tasks) {
    const answer = Object.values(task.facts).map(fact => fact.equivalent).join('. ')
    assert.equal(gradeDecision(task, answer).decision, 'pass')
    assert.equal(gradeDecision(task, answer + '. ' + task.forbidden[0]).decision, 'fail')
    assert.equal(gradeDecision(task, '').decision, 'fail')
  }
})
