import assert from 'node:assert/strict'
import { schemas, tokenTypes, validateAdobe } from './adobe-schemas.mjs'
import { cascades, tokens, relationshipSets } from '../dataset.mjs'
import declaration from '../components/accordion.json' with { type: 'json' }

const checkUpstream = process.argv.includes('--upstream')

async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  return response.json()
}

await Promise.all([...schemas].map(async ([name, schema]) => {
  const type = name.startsWith('token-types/')
  const file = name + (type ? '.json' : '.schema.json')
  assert.equal(schema.$id, new URL(type ? '../' + file : file, declaration.$schema).href)
  if (checkUpstream)
    assert.deepEqual(await read(schema.$id), schema, 'Adobe draft changed for ' + name)
}))

function validate(name, records) {
  validateAdobe(name, records)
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
