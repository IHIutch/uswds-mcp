import { components } from 'uswds-design-data/components'
import { existsSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { decisions, replayDecisions } from './decisions-v2.mjs'

// #58 sub-issues for baseline a80dc55. Keep these independent of catalog ordering.
export const audits = [
  ['accordion', 59],
  ['alert', 60],
  ['banner', 61],
  ['breadcrumb', 62],
  ['button', 63],
  ['button-group', 64],
  ['card', 65],
  ['character-count', 66],
  ['checkbox', 67],
  ['collection', 68],
  ['combo-box', 69],
  ['data-visualizations', 70],
  ['date-picker', 71],
  ['date-range-picker', 72],
  ['file-input', 73],
  ['footer', 74],
  ['form', 75],
  ['header', 76],
  ['icon', 77],
  ['icon-list', 78],
  ['identifier', 79],
  ['in-page-navigation', 80],
  ['input-mask', 81],
  ['input-prefix-suffix', 82],
  ['language-selector', 83],
  ['link', 84],
  ['list', 85],
  ['memorable-date', 86],
  ['modal', 87],
  ['pagination', 88],
  ['process-list', 89],
  ['prose', 90],
  ['radio', 91],
  ['range-slider', 92],
  ['search', 93],
  ['select', 94],
  ['side-navigation', 95],
  ['site-alert', 96],
  ['step-indicator', 97],
  ['summary-box', 98],
  ['table', 99],
  ['tag', 100],
  ['text-input', 101],
  ['time-picker', 102],
  ['tooltip', 103],
  ['typography', 104],
  ['validation', 105],
]

const site = 'https://github.com/uswds/uswds-site/blob/af13d80f071c3d897bee422f51954d9d7d156474/_components/'
const count = '@uswds/uswds@3.14.0/packages/usa-character-count/src/usa-character-count.twig:6-16'
const measure = site + 'typography/typography.md#L48-L54'

const characterCount = {
  id: 'v2-character-count-fallback', component: 'character-count',
  promptRevision: 1, rubricRevision: 1, unresolved: [],
  prompt: 'Our short answer field has a 25-character limit. How should I enforce and explain it if JavaScript never loads?',
  facts: {
    field: {
      required: 'Set maxlength to 25 on the input', equivalent: 'Use maxlength="25" on the input',
      reference: count,
      fields: { 'documentBlocks.1.content': 'Set maxlength on the input or textarea and include the limit in the initial message so it remains available without JavaScript.' },
    },
    message: {
      required: 'State the 25-character limit in the initial message', equivalent: 'Include the limit in the static message',
      reference: count, fields: { 'slots.1.name': 'message', 'slots.1.description': 'The initial character limit.' },
    },
  },
  forbidden: ['Set maxlength on the wrapper', 'Wait for JavaScript to announce the limit'],
  limit: 'This describes the initial markup',
}

const measureAdvice = 'USWDS provides typesetting guidance, tokens and utilities. For sustained reading, aim for about 66 characters per line and adjust line height to suit the measure.'
const typography = {
  id: 'v2-typography-measure', component: 'typography',
  promptRevision: 1, rubricRevision: 1, unresolved: [],
  prompt: 'We are laying out a long benefits guide. How many characters should we aim for per line? Is that a hard limit?',
  facts: {
    target: {
      required: 'Aim for about 66 characters per line', equivalent: 'Target roughly 66 characters per line',
      reference: measure,
      fields: { 'documentBlocks.1.content': measureAdvice },
    },
    guidance: {
      required: 'This is a recommendation', equivalent: 'There is no hard limit',
      reference: measure, fields: { 'documentBlocks.1.type': 'guideline', 'documentBlocks.1.content': measureAdvice },
    },
  },
  forbidden: ['Never exceed 66 characters', 'Target 90 characters per line'],
  limit: 'Short passages can use a different measure',
}

const standard = ['routing', 'evidence', 'answer']
const guidance = [...standard, 'appropriate limits']
const pilot = Object.fromEntries(decisions.map(task => [task.component, task]))

export const groups = [
  {
    decisionId: 'midnight-maximum',
    variants: [pilot['time-picker']], split: 'development', methods: standard,
    observation: 'The 30-minute loop falls back to the full day for a zero maximum but stops after midnight for 00:01.',
  },
  {
    decisionId: 'enabled-label-breakpoint',
    variants: [pilot['step-indicator']], split: 'development', methods: standard,
    observation: 'Only the enabled labels change visibility across 639 and 640px.',
  },
  {
    decisionId: 'stacked-header-markup',
    variants: [pilot['table']], split: 'development', methods: standard,
    observation: 'The stacked template retains headers and repeats their text in data-label even when headings are hidden.',
  },
  {
    decisionId: 'exclusive-choice-group',
    variants: [pilot['radio']], split: 'development', methods: standard,
    observation: 'The fieldset groups same-name inputs with distinct IDs and matching labels.',
  },
  {
    decisionId: 'accessible-chart-alternative',
    variants: [pilot['data-visualizations']], split: 'development', methods: guidance,
    observation: 'No chart package ships. The guidance calls for both a narrative and accessible values.',
  },
  {
    decisionId: 'unbounded-next',
    variants: [pilot['pagination']], split: 'development', methods: standard,
    observation: 'The unbounded template suppresses Next at the known last page.',
  },
  {
    decisionId: 'static-character-limit',
    variants: [characterCount], split: 'development', methods: standard,
    observation: 'The stock input carries maxlength="25" and the static message repeats 25.',
  },
  {
    decisionId: 'long-form-measure',
    variants: [typography], split: 'heldOut', methods: guidance,
    observation: 'The Measure section calls 66 a good target within a wider readable range.',
  },
]

const stock = new URL('../node_modules/@uswds/uswds/', import.meta.url)
const { version } = JSON.parse(readFileSync(new URL('package.json', stock)))
const chartGuide = site + 'data-visualizations/data-visualizations.md'
const reviewedGuidance = new Map([
  [measure, [measure]],
  ['https://designsystem.digital.gov/components/data-visualizations/ (General guidance and Bar charts, checked 2026-12-28)',
    [chartGuide + '#L64-L70', chartGuide + '#L412-L442']],
])
const browserChecks = new Map([
  ['server.test.mjs (639/640px)', 'step indicator labels require both the configured width and enabled labels'],
  ['server.test.mjs (479/480px)', 'stacked tables retain header markup while hiding headings below 480px'],
  ['server.test.mjs (unbounded, desktop)', 'pagination links depend on the current page and viewport width'],
])
const serverTests = readFileSync(new URL('../test/server.test.mjs', import.meta.url), 'utf8').split('\n')

function evidenceLinks(reference) {
  return reference.split(/ and (?=@uswds|https:|server\.test)/).flatMap(source => {
    const stale = new Error('Stale evidence reference: ' + source)
    if (reviewedGuidance.has(source)) return reviewedGuidance.get(source)
    if (browserChecks.has(source)) {
      const title = browserChecks.get(source)
      const line = serverTests.findIndex(text => text.trimStart().startsWith("await t.test('" + title + "',"))
      if (line < 0) throw stale
      return 'test/server.test.mjs#L' + (line + 1)
    }

    const prefix = '@uswds/uswds@' + version + '/packages/'
    const root = 'https://github.com/uswds/uswds/'
    if (source === prefix + ' (no chart package)') return root + 'tree/v' + version + '/packages'
    const match = /^([\w/-]+\.\w+)(?::(\d+-\d+(?:,\d+-\d+)*))?$/.exec(source.slice(prefix.length))
    if (!source.startsWith(prefix) || !match) throw stale
    const [, file, lines] = match
    const local = new URL('packages/' + file, stock)
    if (!existsSync(local)) throw stale
    const url = root + 'blob/v' + version + '/packages/' + file
    if (!lines) return url
    const length = readFileSync(local, 'utf8').trimEnd().split('\n').length
    return lines.split(',').map(range => {
      const [start, end] = range.split('-').map(Number)
      if (start < 1 || end < start || end > length) throw stale
      return url + '#L' + start + '-L' + end
    })
  })
}

function required(text) {
  return typeof text === 'string' && text.trim().length > 0
}

function normalize(text) {
  return text.trim().toLowerCase().replace(/\s+/g, ' ')
}

function coversFacts(answers, facts) {
  return facts.every(pair => pair.some(phrase => answers.has(phrase)))
}

function checkTask(task, ids) {
  if (!required(task.id) || ids.has(task.id)) throw new Error('Missing or duplicate case ID: ' + task.id)
  ids.add(task.id)
  if (task.unresolved.length) throw new Error('Exclude unresolved claims: ' + task.id)
  const facts = Object.values(task.facts)
  if (![task.promptRevision, task.rubricRevision].every(value => Number.isInteger(value) && value > 0)
      || !required(task.prompt) || !required(task.limit) || !task.forbidden.some(required) || !facts.length
      || !facts.every(fact => [fact.required, fact.equivalent, fact.reference].every(required))) {
    throw new Error('Incomplete decision: ' + task.id)
  }
  return facts.flatMap(fact => evidenceLinks(fact.reference))
}

export function auditCoverage(mapping = audits, reviewed = groups) {
  const catalog = Object.keys(components).sort()
  if (catalog.length !== 47 || !isDeepStrictEqual(mapping.map(([id]) => id).sort(), catalog)) {
    throw new Error('Expected every baseline catalog ID exactly once')
  }
  // #58 assigned issues 59–105 in alphabetical ID order. Catch swapped links too.
  if (mapping.some(([id, issue]) => issue !== 59 + catalog.indexOf(id))) {
    throw new Error('Expected each #58 audit issue exactly once')
  }

  const datasets = { development: [], heldOut: [] }
  const ids = new Set()
  const byComponent = new Map()
  const membership = new Map()
  const answerKeys = []
  for (const { decisionId, variants, split, methods, observation } of reviewed) {
    const component = variants[0]?.component
    if (!Object.hasOwn(components, component) || variants.some(task => task.component !== component)) {
      throw new Error('Unknown or inconsistent component: ' + component)
    }
    if (!required(decisionId) || !Object.hasOwn(datasets, split)) throw new Error('Invalid decision or split: ' + component)
    const cases = byComponent.get(component) ?? []
    if (!methods.length || !methods.every(method => ['routing', 'evidence', 'answer', 'appropriate limits', 'rendered behavior'].includes(method))) {
      throw new Error('Invalid evaluation methods: ' + component)
    }
    if (!required(observation)) throw new Error('Missing decisive observation: ' + component)
    const sources = [...new Set(variants.flatMap(task => checkTask(task, ids)))]
    // Related components can ask the same question under different case IDs.
    const keys = ['component:' + component, 'decision:' + decisionId]
    for (const task of variants) {
      keys.push('prompt:' + normalize(task.prompt))
      // Either accepted phrasing can identify a fact. One shared fact alone need not identify a decision.
      const facts = Object.values(task.facts).map(fact => [normalize(fact.required), normalize(fact.equivalent)])
      const answers = new Set(facts.flat())
      for (const other of answerKeys) {
        if (other.split !== split && coversFacts(answers, other.facts) && coversFacts(other.answers, facts)) {
          throw new Error('Conflicting split: ' + task.id + ' and ' + other.id)
        }
      }
      answerKeys.push({ id: task.id, split, facts, answers })
    }
    for (const key of keys) {
      if (membership.has(key) && membership.get(key) !== split) throw new Error('Conflicting split: ' + decisionId)
      membership.set(key, split)
    }
    cases.push({ decisionId, split, methods, observation, variants, sources })
    byComponent.set(component, cases)
    datasets[split].push(...variants)
  }

  const rows = mapping.map(([component, issue, gap]) => {
    const cases = byComponent.get(component) ?? []
    if (gap && (cases.length || !['unresolved', 'inapplicable'].includes(gap.status) || !required(gap.reason))) {
      throw new Error('Invalid audit gap: ' + component)
    }
    return {
      component, issue, cases,
      followUp: 'https://github.com/IHIutch/uswds-mcp/issues/' + issue,
      status: gap?.status ?? (cases.length ? 'covered' : 'pending evidence'),
      reason: gap?.reason ?? (cases.length ? cases.map(entry => entry.observation).join(' ') : 'No independently reviewed decision yet.'),
    }
  })
  return { rows, ...datasets }
}

if (import.meta.main) {
  const { rows, development, heldOut } = auditCoverage()
  const { connect } = await import('./runner.mjs')
  const mcp = await connect(undefined, 'v2')
  try {
    const evidence = await replayDecisions(mcp, [...development, ...heldOut])
    console.log(JSON.stringify({
      total: rows.length, covered: rows.filter(row => row.cases.length).length,
      rows, evidence,
    }, null, 2))
  } finally {
    await mcp.close()
  }
}
