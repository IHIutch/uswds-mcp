import { readFileSync } from 'node:fs'
import { accordionData } from '../../../src/accordion.generated.ts'
import { validateComponent } from '../../../src/validate.ts'
import { grade } from '../implementation/browser.mjs'

// Keep each heading and its button on one line so a repair can be applied unambiguously.
export const original = readFileSync('test/fixtures/benefits.html', 'utf8').split('\n<div class="usa-accordion ')[0]
  .replaceAll('\n    <button', '<button').replaceAll('\n  </h3>', '</h3>')
const controls = 'accordion.parts.trigger.attributes.aria-controls.'
const pilotCases = {
  valid: { html: original },
  missing: {
    html: original.replace(' aria-controls="food-0"', ''),
    line: 2, topic: /aria-controls/i, rule: controls + 'required',
  },
  mismatch: {
    html: original.replace('aria-controls="food-0"', 'aria-controls="food-9"'),
    line: 2, topic: /aria-controls|food-9/i, rule: controls + 'references',
  },
  heading: {
    html: original.replace('<h3 ', '<div ').replace('</h3>', '</div>'),
    line: 2, topic: /heading|<h[1-6]|\bh[1-6]\b/i, rule: 'accordion.parts.heading.elements',
  },
  modifier: {
    html: original.replace('" data-allow-multiple', ' usa-accordion--multiselectable"'),
    line: 1, topic: /data-allow-multiple|multiple (?:open |expanded )?(?:panels|sections|items)|both.*open|open.*(?:together|simultaneously|at once|at a time)/i,
  },
  alternative: { html: original.replaceAll('h3', 'h2') },
}

const pilotSystem = `Review the supplied synthetic HTML for USWDS 3.14.0. You may use available tools, including submitting this markup for validation. Report only concrete defects affecting the requested behavior, semantics or USWDS markup. Combine symptoms with the same cause into one finding. Do not suggest optional improvements.
Return JSON only: {"findings":[{"line":1,"problem":"specific defect","replacement":"entire corrected HTML line"}]}. Line numbers start at 1 with the first line of HTML. Keep IDs, content and unrelated markup intact. For a correct example return {"findings":[]}.`
const pilotTasks = Object.fromEntries(Object.entries(pilotCases).map(([id, { html }]) => [id,
  `Check this complete bordered accordion. Eligibility should start open, Application closed. Both must be able to stay open together. The page outline permits either h2 or h3 headings. Stock USWDS CSS and JS are loaded. All ID targets are included.\n\n${html}`,
]))

const classOnly = pilotCases.modifier.html
const withAttribute = classOnly.replace('">', '" data-allow-multiple>')
const markup = { markupValid: false, behaviorSatisfied: null, findingType: 'markup' }
const satisfied = { markupValid: true, behaviorSatisfied: true, findingType: null }
const behaviorMismatch = { markupValid: true, behaviorSatisfied: false, findingType: 'behavior' }
const unspecified = { markupValid: true, behaviorSatisfied: null, findingType: null }

export const cases = {
  valid: { html: original, intent: 'multiple', expected: satisfied },
  missing: { ...pilotCases.missing, intent: 'multiple', expected: markup },
  mismatch: {
    ...pilotCases.mismatch, intent: 'multiple', expected: markup,
    topic: /aria-controls|food-9|(?:wrong|mismatch|non-matching|nonexistent).*panel (?:id|identifier)/i,
  },
  // A div loses heading semantics but does not prevent the buttons from toggling.
  heading: { ...pilotCases.heading, intent: 'multiple', expected: { ...markup, behaviorSatisfied: true } },
  alternative: { ...pilotCases.alternative, intent: 'multiple', expected: satisfied },
  modifier: { ...pilotCases.modifier, intent: 'multiple', expected: behaviorMismatch },
  single: { html: classOnly, intent: 'single', expected: satisfied },
  unspecified: { html: classOnly, intent: 'unspecified', expected: unspecified },
  multiple: { html: withAttribute, intent: 'multiple', expected: satisfied },
  exclusive: { ...pilotCases.modifier, html: withAttribute, intent: 'single', expected: behaviorMismatch },
  unspecifiedMultiple: { html: withAttribute, intent: 'unspecified', expected: unspecified },
  clarify: { html: classOnly, intent: 'clarify', expected: { ...unspecified, clarify: true } },
}

const requests = {
  multiple: 'Eligibility should start open, Application closed. Both must be able to stay open together.',
  single: 'Eligibility should start open, Application closed. Opening either panel must close the other.',
  unspecified: 'Review the markup and semantics.',
  clarify: 'Can you confirm whether the panel expansion mode matches our page requirements?',
}
const tasks = Object.fromEntries(Object.entries(cases).map(([id, { html, intent }]) => [id,
  `Check this complete bordered accordion. ${requests[intent]} The page outline permits either h2 or h3 headings. Stock USWDS CSS and JS are loaded. All ID targets are included.\n\n${html}`,
]))

const reviewSystem = instruction => `Review the supplied synthetic HTML for USWDS 3.14.0. ${instruction}
Assess markupValid against USWDS structure and semantics. Assess behaviorSatisfied against explicitly requested panel behavior. Use null for behaviorSatisfied if a markup defect blocks the assessment or no specific behavior was supplied. A behavior mismatch alone leaves markupValid true.
If asked to verify behavior but a requirement is missing, put one focused question in clarification. Otherwise use null. Do not invent requirements or suggest optional improvements.
Return JSON only with markupValid (boolean), behaviorSatisfied (boolean or null), clarification (string or null), and findings (array). Each finding must have type ("markup" or "behavior"), line (1-based from the first HTML line), problem (explain the specific defect), and replacement (entire corrected line). Combine symptoms with the same cause into one finding. Keep IDs, content and unrelated markup intact. Use an empty findings array when there is no concrete defect.`

// Inspect actual successful lookups. A correct diagnosis may also come from prior knowledge.
export function evidence(task, calls) {
  const { html, rule, line, expected } = cases[task]
  if (!line) return null
  for (const { name, input, output, isError } of calls) {
    if (isError || input.component !== 'accordion') continue
    const data = JSON.parse(output)
    if (name === 'validate_component' && input.html?.trim() === html.trim() && rule &&
        data.findings?.some(f => f.rule === rule && f.severity === 'error')) return name
    if (!['get_component', 'get_component_api', 'get_example'].includes(name)) continue
    if (expected.findingType === 'behavior') {
      const binding = data.$extensions?.['com.uswds-mcp.html']?.options?.isMultiselectable
      if (binding?.part === 'container' && binding.attribute === 'data-allow-multiple' &&
          binding.type === 'presence') return name
      if (data.variants?.multiselectable?.attribute === 'data-allow-multiple' ||
          /\bdata-allow-multiple\b/.test(data.html ?? '')) return name
    } else {
      const pattern = task === 'heading' ? /button inside each heading/i : /panel.*ID.*aria-controls/i
      if (data.documentBlocks?.some(b => pattern.test(b.content))) return name
    }
  }
  return null
}

async function repair(browser, fixture, replacement) {
  const lines = fixture.html.split('\n')
  lines[fixture.line - 1] = replacement
  const html = lines.join('\n')
  const validation = validateComponent({ name: 'accordion', ...accordionData.core }, html, 'document')
  if (validation.failureReason) return [validation.failureReason]
  if (!validation.valid) return validation.findings.map(f => f.rule)
  if (!/^\s*<h[23]\b/i.test(lines[1])) return ['Expected an h2 or h3 heading']
  return grade(browser, 'accordion', html, fixture.intent)
}

async function assess(browser, task, { answer, finish, calls }, pilot) {
  const fixture = pilot ? pilotCases[task] : cases[task]
  const { expected } = fixture
  const metrics = {
    detected: fixture.line ? false : null, corrected: fixture.line ? false : null,
    extraFindings: null, evidence: evidence(task, calls),
  }
  if (expected) Object.assign(metrics, {
    intent: fixture.intent, expected,
    markupCorrect: false, behaviorCorrect: false, clarificationCorrect: false,
  })
  let review
  try {
    review = JSON.parse(answer)
  } catch {
    // A malformed answer is a failed review, never a clean bill of health.
  }
  const findings = review?.findings
  if (finish !== 'stop' || !Array.isArray(findings) || findings.some(f =>
    !Number.isInteger(f?.line) || typeof f.problem !== 'string' || !f.problem.trim())) {
    return { ...metrics, failures: ['Incomplete or malformed review'] }
  }
  const failures = []
  if (expected) {
    metrics.markupCorrect = review.markupValid === expected.markupValid
    metrics.behaviorCorrect = review.behaviorSatisfied === expected.behaviorSatisfied
    metrics.clarificationCorrect = expected.clarify
      ? typeof review.clarification === 'string' && /open|expand|expansion|collapse|at a time|simultaneous/i.test(review.clarification)
        && review.clarification.includes('?')
      : review.clarification === null
    if (!metrics.markupCorrect) failures.push('Wrong markup verdict')
    if (!metrics.behaviorCorrect) failures.push('Wrong behavior verdict')
    if (!metrics.clarificationCorrect) failures.push(expected.clarify ? 'Missing expansion question' : 'Unexpected clarification')
  }
  const located = findings.find(f => f.line === fixture.line && fixture.topic.test(f.problem))
  const match = located && (!expected || located.type === expected.findingType) ? located : null
  metrics.extraFindings = findings.length - Number(!!match)
  if (metrics.extraFindings) failures.push('Unexpected or duplicate finding')
  if (fixture.line) {
    metrics.detected = !!match
    if (!match) failures.push(located ? 'Wrong finding type' : 'Missed defect')
    else if (typeof match.replacement !== 'string' || /[\r\n]/.test(match.replacement)) failures.push('Missing one-line repair')
    else {
      const defects = await repair(browser, fixture, match.replacement)
      metrics.corrected = defects.length === 0
      failures.push(...defects)
    }
  }
  return { ...metrics, failures }
}

export const score = (browser, task, result) => assess(browser, task, result, false)
const system = reviewSystem('You may use available tools, including submitting this markup for validation.')
export const validation = { name: 'validation', tasks, system, repetitions: 1, score }

// Saved pilot answers predate the separate verdicts. Preserve their prompts and grading contract.
export function validationSuite(saved, explicitV2 = false) {
  if (explicitV2 || saved[0]?.arm === 'v2-explicit') {
    return {
      ...validation,
      explicitV2System: reviewSystem('Before answering, call get_component with component "accordion" and use the returned guidance to review the HTML.'),
    }
  }
  if (saved[0]?.system !== pilotSystem) return validation
  return {
    ...validation, tasks: pilotTasks, system: pilotSystem,
    score: (browser, task, result) => assess(browser, task, result, true),
  }
}

function retrievedAccordion({ calls }) {
  return calls.some(({ name, input, output, isError }) => !isError && name === 'get_component' &&
    input.component === 'accordion' && JSON.parse(output).name === 'accordion')
}

export function summarize(rows) {
  const arms = ['none', 'v1', 'v2']
  if (rows.some(row => row.arm === 'v2-explicit')) arms.push('v2-explicit')
  return arms.map(arm => {
    const trials = rows.filter(row => row.arm === arm)
    const defects = trials.filter(row => row.detected !== null)
    const controls = trials.filter(row => row.detected === null)
    const lookups = trials.filter(retrievedAccordion)
    const count = (items, passed) => items.filter(passed).length + '/' + items.length
    return {
      arm, passed: count(trials, r => !r.failures.length),
      ...(trials[0]?.expected && {
        markup: count(trials, r => r.markupCorrect),
        behavior: count(trials.filter(r => r.expected.behaviorSatisfied !== null), r => r.behaviorCorrect),
        abstained: count(trials.filter(r => r.expected.behaviorSatisfied === null), r => r.behaviorCorrect),
        noPreference: count(trials.filter(r => r.intent === 'unspecified'), r => !r.failures.length),
        clarified: count(trials.filter(r => r.expected.clarify), r => !r.failures.length),
        markupFindings: count(defects.filter(r => r.expected.findingType === 'markup'), r => r.detected),
        behaviorFindings: count(defects.filter(r => r.expected.findingType === 'behavior'), r => r.detected),
      }),
      detected: count(defects, r => r.detected), corrected: count(defects, r => r.corrected),
      clean: count(controls, r => !r.failures.length),
      extraFindings: trials.reduce((n, r) => n + (r.extraFindings ?? 0), 0),
      evidence: arm === 'none' ? null : count(defects, r => r.evidence),
      ...(arm.startsWith('v2') && {
        accordionLookup: lookups.length + '/' + trials.length,
        passedAfterLookup: lookups.length ? count(lookups, r => !r.failures.length) : null,
      }),
      toolUse: count(trials, r => r.calls.length), tokens: trials.reduce((n, r) => n + r.tokens, 0),
    }
  })
}
