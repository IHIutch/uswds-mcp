import { Validator } from '@cfworker/json-schema'
import declaration from '../docs/public/design-data/accordion.json' with { type: 'json' }

// Keep the external draft check separate from the offline suite.
async function schema(name) {
  const url = new URL(name + '.schema.json', declaration.$schema)
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  return response.json()
}

const [component, ...dependencies] = await Promise.all(
  ['component', 'token', 'accessibility', 'document-block'].map(schema),
)
const validator = new Validator(component, '2020-12', false)
for (const dependency of dependencies) validator.addSchema(dependency)
const result = validator.validate(declaration)
if (!result.valid) throw new Error(JSON.stringify(result.errors, null, 2))
console.log(`Verified ${declaration.name} against ${component.$id}`)
