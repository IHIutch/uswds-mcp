import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { compare, prepare } from './review-v2.mjs'
import { digest } from './fixtures-v2.mjs'

function read(path) {
  return JSON.parse(readFileSync(path))
}

function save(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.log(path)
}

const { positionals: [action, path], values } = parseArgs({
  allowPositionals: true,
  options: { grades: { type: 'string' }, series: { type: 'string' }, upload: { type: 'boolean' } },
})
if (action === 'sync') {
  const { withTracing } = await import('./langfuse.mjs')
  const { syncDecisions } = await import('./langfuse-v2.mjs')
  console.log('Changed fixtures', await withTracing(syncDecisions))
} else if (action === 'prepare' && path) {
  const { key, packet } = prepare(read(path))
  save(path + '.private.json', key)
  save(path + '.packet.json', packet)
} else if (action === 'score' && path) {
  const run = read(path)
  const key = read(path + '.private.json')
  const grades = values.grades ? read(values.grades) : {}
  if (values.grades || run.manifest.model !== 'scripted') {
    for (const { id } of Object.values(key.answers)) {
      if (!grades[id]) throw new Error('Missing blind grade for ' + id)
    }
  }
  const report = compare(run, key, grades, values.series ? read(values.series) : {})
  const output = path + '.' + digest(report) + '.report.json'
  saveReport(output, report)
  console.table(report.cases.map(c => ({ case: c.id, A: c.A.passRate, B: c.B.passRate, deltaPP: c.deltaPP })))
  console.log(report.counts, 'Mean change (pp)', report.deltaPP)
  for (const warning of report.warnings) console.warn(warning)
  if (values.upload) {
    const { withTracing } = await import('./langfuse.mjs')
    const { publish } = await import('./langfuse-v2.mjs')
    console.log(await withTracing(lf => publish(lf, report)))
  }
} else {
  throw new Error('Use prepare RUN, score RUN [--grades FILE] [--series FILE] [--upload], or sync')
}

function saveReport(path, report) {
  try {
    save(path, report)
  } catch (error) {
    if (error.code !== 'EEXIST' || digest(read(path)) !== digest(report)) throw error
    console.log(path)
  }
}
