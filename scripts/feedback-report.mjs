import { execFileSync } from 'node:child_process'

// Request only aggregated feedback counts. Never download individual request logs.
const dimension = process.argv[2] ?? 'component'
const dimensions = ['component', 'impact', 'toolName', 'uswdsVersion']
if (!dimensions.includes(dimension)) throw new Error('Choose ' + dimensions.join(', '))
const end = Date.now()
const filters = [
  { key: '$workers.scriptName', operation: 'eq', type: 'string', value: 'uswds-mcp' },
  { key: 'event', operation: 'eq', type: 'string', value: 'uswds_feedback' },
]
const groups = ['kind', 'topic', dimension].map(value => ({ type: 'string', value }))
const output = execFileSync('cf', [
  'o11y', 'telemetry', 'query', '--view', 'calculations', '--chart-type', 'aggregate',
  '--query-id', 'uswds-feedback', '--timeframe-from', String(end - 7 * 86400000), '--timeframe-to', String(end),
  '--parameters-filters', JSON.stringify(filters), '--parameters-group-bys', JSON.stringify(groups),
  '--parameters-calculations', JSON.stringify([{ operator: 'count', alias: 'reports' }]),
], { encoding: 'utf8' })
const rows = JSON.parse(output).calculations[0].aggregates
if (rows.length) console.log(JSON.stringify(rows, null, 2))
else console.log('No matching feedback in retained Worker logs for the past seven days.')
