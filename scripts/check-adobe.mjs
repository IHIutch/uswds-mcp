import assert from 'node:assert/strict'
import { Validator } from '@cfworker/json-schema'
import { cascades, tokens, relationshipSets } from '../dataset.mjs'
import declaration from '../components/accordion.json' with { type: 'json' }

// Revisit the pin deliberately. Draft v0 URLs can change in place.
const revision = 'ac2f76e914f3252692bab82fe5544e4a8fc40483'
const source = 'https://raw.githubusercontent.com/adobe/spectrum-design-data/' +
  revision + '/packages/design-data-spec/schemas/'
const checkUpstream = process.argv.includes('--upstream')

async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  return response.json()
}

async function load(name) {
  const type = name.startsWith('token-types/')
  const file = name + (type ? '.json' : '.schema.json')
  const schema = await read(new URL(file, source))
  assert.equal(schema.$id, new URL(type ? '../' + file : file, declaration.$schema).href)
  if (checkUpstream)
    assert.deepEqual(await read(schema.$id), schema, 'Adobe draft changed for ' + name)
  return [name, schema]
}

const tokenTypes = ['color', 'alias', 'dimension', 'font-family'].map(type => 'token-types/' + type)
const schemas = new Map(await Promise.all([
  ...tokenTypes, 'token-types/token', 'component', 'token', 'accessibility', 'document-block', 'value-types/color',
  'state-declaration', 'anatomy-part', 'cascade-file', 'relationship',
].map(load)))

function validate(name, records) {
  const validator = new Validator(schemas.get(name), '2020-12', false)
  for (const [key, dependency] of schemas)
    if (key !== name) validator.addSchema(dependency)
  for (const [index, record] of records.entries()) {
    const result = validator.validate(record)
    assert.deepEqual(result.errors, [], `${name}[${index}] ${JSON.stringify(result.errors)}`)
  }
  console.log(`Verified ${records.length} × ${name}`)
}

validate('component', [declaration])
validate('state-declaration', declaration.states)
validate('anatomy-part', declaration.anatomy)
validate('cascade-file', cascades)
validate('value-types/color', tokens.filter(token => token.name.property === 'color' && 'value' in token).map(token => token.value))
validate('relationship', relationshipSets)

for (const type of tokenTypes)
  validate(type, tokens.filter(token => token.$schema === schemas.get(type).$id))
