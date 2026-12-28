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

const observations = {
  'time-picker': 'The 30-minute loop falls back to the full day for a zero maximum but stops after midnight for 00:01.',
  'step-indicator': 'Only the enabled labels change visibility across 639 and 640px.',
  table: 'The stacked template retains headers and repeats their text in data-label even when headings are hidden.',
  radio: 'The fieldset groups same-name inputs with distinct IDs and matching labels.',
  'data-visualizations': 'No chart package ships. The guidance calls for both a narrative and accessible values.',
  pagination: 'The unbounded template suppresses Next at the known last page.',
  'character-count': 'The stock input carries maxlength="25" and the static message repeats 25.',
  typography: 'The Measure section calls 66 a good target within a wider readable range.',
}

function group(task, split) {
  const methods = ['routing', 'evidence', 'answer']
  if (['data-visualizations', 'typography'].includes(task.component)) methods.push('appropriate limits')
  return { split, methods, observation: observations[task.component], variants: [task] }
}

export const groups = [
  ...decisions.map(task => group(task, 'development')),
  group(characterCount, 'development'),
  group(typography, 'heldOut'),
]

const stock = new URL('../node_modules/@uswds/uswds/', import.meta.url)
const { version } = JSON.parse(readFileSync(new URL('package.json', stock)))
const chartGuide = site + 'data-visualizations/data-visualizations.md#L64-L70'

function evidenceLinks(reference) {
  return reference.split(/ and (?=@uswds|https:|server\.test)/).flatMap(source => {
    if (source.startsWith('server.test.mjs (')) return 'test/server.test.mjs'
    if (source.startsWith('https://designsystem.digital.gov/components/data-visualizations/')) return chartGuide
    if (source === measure) return measure
    const prefix = '@uswds/uswds@' + version + '/packages/'
    const [file, lines] = source.slice(prefix.length).split(/[ :]/)
    if (!source.startsWith(prefix) || !existsSync(new URL('packages/' + file, stock))) {
      throw new Error('Stale evidence reference: ' + source)
    }
    const root = 'https://github.com/uswds/uswds/'
    if (!file) return root + 'tree/v' + version + '/packages'
    const url = root + 'blob/v' + version + '/packages/' + file
    return lines ? lines.split(',').map(range => url + '#L' + range.replace('-', '-L')) : url
  })
}

function required(text) {
  return typeof text === 'string' && text.trim().length > 0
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
  const issues = new Set(mapping.map(([, issue]) => issue))
  if (issues.size !== 47 || !mapping.every(([, issue]) => Number.isInteger(issue) && issue >= 59 && issue <= 105)) {
    throw new Error('Expected each #58 audit issue exactly once')
  }

  const datasets = { development: [], heldOut: [] }
  const ids = new Set()
  const byComponent = new Map()
  for (const { variants, split, methods, observation } of reviewed) {
    const component = variants[0]?.component
    if (!Object.hasOwn(components, component) || variants.some(task => task.component !== component)) {
      throw new Error('Unknown or inconsistent component: ' + component)
    }
    // Keep even separately authored paraphrases on the same side.
    const cases = byComponent.get(component) ?? []
    if (!Object.hasOwn(datasets, split) || cases.some(entry => entry.split !== split)) {
      throw new Error('Invalid or conflicting split: ' + component)
    }
    if (!methods.length || !methods.every(method => ['routing', 'evidence', 'answer', 'appropriate limits', 'rendered behavior'].includes(method))) {
      throw new Error('Invalid evaluation methods: ' + component)
    }
    if (!required(observation)) throw new Error('Missing decisive observation: ' + component)
    const sources = [...new Set(variants.flatMap(task => checkTask(task, ids)))]
    cases.push({ split, methods, observation, variants, sources })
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
