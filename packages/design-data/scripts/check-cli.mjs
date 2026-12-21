import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import component from '../components/accordion.json' with { type: 'json' }
import { resolveSettings } from '../resolve.mjs'
import { tokens, relationships } from '../dataset.mjs'

const schemas = process.env.SCHEMAS
if (!schemas || !existsSync(join(schemas, 'component.schema.json')) || !existsSync(join(schemas, 'token-file.json')))
  throw new Error('Set SCHEMAS to the pinned Adobe design-data-spec/schemas directory')

function cli(args, input) {
  return JSON.parse(execFileSync('design-data', args, { encoding: 'utf8', input }))
}

const flags = ['--schema-path', schemas, '--format', 'json']
const dataset = cli(['validate-dataset', '.', '--strict', '--spec-schemas', schemas, ...flags])
assert.deepEqual(dataset.errors, [])
assert.deepEqual(dataset.warnings, [])
assert.equal(dataset.valid, true)

const audit = cli(['validate', 'tokens', '--components-path', 'components', '--relationships-path', 'relationships', ...flags])
assert.deepEqual(audit.errors, [])
assert.equal(audit.valid, true)
for (const warning of audit.warnings) console.warn(warning.rule_id, warning.message)

// Resolve the exact relationship UUIDs. A property-only lookup cannot distinguish two colors.
const settings = resolveSettings(component, tokens, relationships)
const results = cli(['resolve-values'], JSON.stringify({
  records: [...tokens, ...relationships].map(raw => ({ id: raw.uuid, source: 'uswds', raw })),
  modeSets: [],
  queries: relationships.map(row => ({ id: row.uuid, context: {} })),
}))
for (const row of relationships) {
  const result = results.find(entry => entry.id === row.uuid)
  assert.equal(result.issue, null)
  const setting = row.$extensions['com.uswds-mcp'].setting
  const { tokenPath, resolvedValue } = settings.get(setting)
  const path = tokenPath.map(key => tokens.find(token => token.name.legacyKey === key).uuid)
  assert.deepEqual(result.chain, [row.uuid, ...path])
  if (row.scope.property === 'color') {
    const channels = resolvedValue.slice(1).match(/../g).map(hex => parseInt(hex, 16))
    assert.equal(result.value, 'rgb(' + channels.join(', ') + ')')
  } else assert.equal(result.value, resolvedValue)
  console.log(setting, '→', tokenPath.join(' → '), '→', result.value)
}
