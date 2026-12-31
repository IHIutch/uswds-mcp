import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright-core'
import { accordionData } from '../src/accordion.generated.ts'
import { validateComponent } from '../src/validate.ts'
import { grade } from '../evals/promptfoo/implementation/browser.mjs'
import { compare } from '../evals/promptfoo/trials.mjs'
import { cases, evidence, original, score, summarize, validation, validationSuite } from '../evals/promptfoo/validation/cases.mjs'

const problems = {
  missing: 'Eligibility is missing aria-controls.',
  mismatch: 'aria-controls points to food-9 instead of food-0.',
  heading: 'The first button is in a div instead of a heading.',
  exclusive: 'data-allow-multiple keeps both panels open when one should close.',
  modifier: 'The class alone cannot keep multiple panels open. The container needs data-allow-multiple.',
}
function finding(task) {
  const behavior = ['modifier', 'exclusive'].includes(task)
  const line = behavior ? 1 : 2
  const html = task === 'exclusive' ? cases.single.html : task === 'modifier' ? cases.multiple.html : original
  return { type: behavior ? 'behavior' : 'markup', line, problem: problems[task], replacement: html.split('\n')[line - 1] }
}

function answer(task) {
  const markupValid = !['missing', 'mismatch', 'heading'].includes(task)
  const unknown = ['missing', 'mismatch', 'unspecified', 'unspecifiedMultiple', 'clarify'].includes(task)
  return {
    markupValid,
    behaviorSatisfied: unknown ? null : !['modifier', 'exclusive'].includes(task),
    clarification: task === 'clarify' ? 'Should multiple panels be able to stay open?' : null,
    findings: problems[task] ? [finding(task)] : [],
  }
}

test('fixture expectations agree with USWDS markup checks and browser behavior independently', async t => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  t.after(() => browser.close())
  for (const [task, { html, expected, intent }] of Object.entries(cases)) {
    const result = validateComponent({ name: 'accordion', ...accordionData.core }, html, 'document')
    assert.equal(result.valid, expected.markupValid, task)
    if (expected.behaviorSatisfied !== null) {
      const failures = await grade(browser, 'accordion', html, intent)
      assert.equal(failures.length === 0, expected.behaviorSatisfied, task)
      if (!expected.behaviorSatisfied) assert.ok(failures.some(f => f.startsWith('Enter')), task)
    }
  }
  for (const group of [['modifier', 'single', 'unspecified', 'clarify'], ['multiple', 'exclusive', 'unspecifiedMultiple']]) {
    assert.equal(new Set(group.map(task => cases[task].html)).size, 1)
    assert.equal(new Set(group.map(task => validation.tasks[task])).size, group.length)
  }
})

test('Accordion review fixtures isolate defects and the scorer rejects bad diagnoses and repairs', async t => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  t.after(() => browser.close())
  const review = (task, findings, overrides) => score(browser, task, {
    finish: 'stop', answer: JSON.stringify({ ...answer(task), findings, ...overrides }), calls: [],
  })
  const misclassified = await review('modifier', [{ ...finding('modifier'), type: 'markup' }], { markupValid: false })
  assert.equal(misclassified.markupCorrect, false)
  assert.equal(misclassified.behaviorCorrect, true)
  assert.ok(misclassified.failures.includes('Wrong finding type'))
  assert.equal((await review('heading', [finding('heading')], { behaviorSatisfied: false })).behaviorCorrect, false)
  assert.equal((await review('unspecified', [], { behaviorSatisfied: true })).behaviorCorrect, false)
  assert.equal((await review('unspecified', [finding('modifier')])).extraFindings, 1)
  assert.equal((await review('clarify', [], { clarification: null })).clarificationCorrect, false)
  assert.equal((await review('clarify', [], { clarification: 'What color is the panel?' })).clarificationCorrect, false)
  assert.equal((await review('single', [], { clarification: 'Should both panels stay open?' })).clarificationCorrect, false)
  const noChange = { ...finding('exclusive'), replacement: cases.multiple.html.split('\n')[0] }
  assert.equal((await review('exclusive', [noChange])).corrected, false)
  assert.equal((await review('valid', [finding('missing')])).extraFindings, 1)
  assert.equal((await review('alternative', [])).extraFindings, 0)
  assert.equal((await review('missing', [])).detected, false)
  assert.equal((await review('missing', [{ ...finding('missing'), problem: 'Wrong font' }])).detected, false)
  assert.equal((await review('heading', [{ ...finding('heading'), line: 4 }])).detected, false)
  const level = { ...finding('heading'), replacement: finding('heading').replacement.replaceAll('h3', 'h4') }
  assert.equal((await review('heading', [level])).corrected, false)
  const withBoth = cases.modifier.html.split('\n')[0].replace('>', ' data-allow-multiple>')
  const repair = { ...finding('modifier'), replacement: withBoth }
  assert.deepEqual((await review('modifier', [repair])).failures, [])
  assert.equal((await review('modifier', [{ ...repair, problem: 'Invalid usa-accordion--multiselectable class' }])).detected, false)
  const wrong = await review('modifier', [{ ...finding('modifier'), replacement: '<div class="usa-accordion usa-accordion--bordered">' }])
  assert.equal(wrong.detected, true)
  assert.equal(wrong.corrected, false)
  assert.equal((await review('mismatch', [finding('mismatch'), finding('mismatch')])).extraFindings, 1)
  assert.ok((await score(browser, 'valid', { finish: 'stop', answer: 'Looks fine', calls: [] })).failures.length)
})

test('Accordion evidence distinguishes the HTML presence binding from a design option alone', () => {
  const lookup = isMultiselectable => evidence('modifier', [{
    name: 'get_component', input: { component: 'accordion' },
    output: JSON.stringify({
      options: { isMultiselectable: { type: 'boolean' } },
      $extensions: { 'com.uswds-mcp.html': { options: { isMultiselectable } } },
    }),
  }])
  const binding = { part: 'container', attribute: 'data-allow-multiple', type: 'presence' }
  assert.equal(lookup(undefined), null)
  assert.equal(lookup({ ...binding, type: 'value' }), null)
  assert.equal(lookup({ ...binding, part: 'trigger' }), null)
  assert.equal(lookup(binding), 'get_component')
})

test('scripted Promptfoo reviews use real MCP evidence without grading tool selection as correctness', async () => {
  process.env.PROMPTFOO_DISABLE_TELEMETRY = '1'
  process.env.PROMPTFOO_DISABLE_UPDATE = '1'
  const rows = []
  const summary = await compare({
    suite: validation, model: 'scripted', record: row => rows.push(row),
    async complete({ messages, tools }) {
      const task = Object.keys(cases).find(id => messages[1].content === validation.tasks[id])
      const { html, line, rule } = cases[task]
      assert.ok(messages[1].content.endsWith(html))
      assert.equal(messages[1].content.includes('accordion.parts.'), false)
      const usage = { total_tokens: 1 }
      if (tools && messages.length === 2) {
        const v2 = tools.some(tool => tool.function.name === 'get_component')
        const args = v2 ? { component: 'accordion' } : { component: 'accordion', scope: 'document', html }
        return { usage, choices: [{ message: { role: 'assistant', tool_calls: [{
          id: 'lookup', type: 'function', function: { name: v2 ? 'get_component' : 'validate_component', arguments: JSON.stringify(args) },
        }] } }] }
      }
      if (tools) {
        const result = JSON.parse(messages.at(-1).content)
        if (result.findings) {
          if (rule) assert.ok(result.findings.some(f => f.rule === rule && f.location.line === line), task)
          else assert.equal(result.valid, true, task)
        } else assert.equal(result.name, 'accordion')
      }
      const content = JSON.stringify(answer(task))
      return { usage, choices: [{ finish_reason: 'stop', message: { content } }] }
    },
  })
  assert.equal(summary.stats.successes, 36)
  for (const result of summarize(rows)) {
    assert.equal(result.markup, '12/12')
    assert.equal(result.behavior, '7/7')
    assert.equal(result.abstained, '5/5')
    assert.equal(result.noPreference, '2/2')
    assert.equal(result.clarified, '1/1')
    assert.equal(result.markupFindings, '3/3')
    assert.equal(result.behaviorFindings, '2/2')
  }
  const modifier = rows.find(row => row.task === 'modifier' && row.arm === 'v2')
  const html = JSON.parse(modifier.calls[0].output).$extensions?.['com.uswds-mcp.html']
  assert.equal(modifier.evidence, html ? 'get_component' : null)
  assert.deepEqual(summarize(rows).map(r => r.evidence), [null, '3/5', html ? '5/5' : '3/5'])
  assert.equal(rows.filter(row => row.arm === 'none').every(row => row.calls.length === 0), true)
})

test('explicit v2 isolates lookup compliance from review quality and survives replay', async () => {
  process.env.PROMPTFOO_DISABLE_TELEMETRY = '1'
  process.env.PROMPTFOO_DISABLE_UPDATE = '1'
  const rows = []
  const tasks = { valid: validation.tasks.valid, single: validation.tasks.single }
  const suite = { ...validationSuite([], true), tasks }
  await compare({
    suite, model: 'scripted', record: row => rows.push(row),
    async complete({ messages, tools }) {
      const usage = { total_tokens: 1 }
      const explicit = messages[0].content.includes('call get_component')
      const valid = messages[1].content === tasks.valid
      if (explicit) {
        assert.deepEqual(tools.map(t => t.function.name), ['get_component'])
        if (valid && messages.length === 2) {
          return { usage, choices: [{ message: { role: 'assistant', tool_calls: [{
            id: 'lookup', type: 'function', function: { name: 'get_component', arguments: '{"component":"accordion"}' },
          }] } }] }
        }
      } else assert.equal(messages[0].content, validation.system)
      // One incorrect review after a lookup and one correct answer that ignored the instruction.
      const content = JSON.stringify({ ...answer('valid'), markupValid: !(explicit && valid) })
      return { usage, choices: [{ finish_reason: 'stop', message: { content } }] }
    },
  })
  assert.equal(rows.length, 8)
  for (const row of rows) assert.equal(row.prompt, tasks[row.task])
  const [, , optional, control] = summarize(rows)
  assert.equal(optional.accordionLookup, '0/2')
  assert.equal(control.accordionLookup, '1/2')
  assert.equal(control.passedAfterLookup, '0/1')
  assert.equal(control.passed, '1/2')
  const replayed = []
  const resumed = { ...validationSuite(rows.slice(0, 1)), tasks }
  await compare({ suite: resumed, model: 'scripted', saved: rows, replay: true, record: row => replayed.push(row) })
  assert.deepEqual(summarize(replayed), summarize(rows))
})
