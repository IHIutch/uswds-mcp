import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Validator } from '@cfworker/json-schema'

const packageRoot = dirname(fileURLToPath(import.meta.resolve('@adobe/design-data-spec/package.json')))
// Some referenced schemas ship in the package without individual export entries.
export const schemaDirectory = join(packageRoot, 'schemas')
export const tokenTypes = ['color', 'alias', 'dimension', 'font-family'].map(type => 'token-types/' + type)

const names = [
  ...tokenTypes, 'token-types/token', 'component', 'token', 'accessibility', 'document-block', 'value-types/color',
  'state-declaration', 'anatomy-part', 'cascade-file', 'relationship',
]

export function schemaLocation(name) {
  const token = name.startsWith('token-types/')
  const file = name + (token ? '.json' : '.schema.json')
  return { file, relativeUrl: token ? '../' + file : file }
}

export const schemas = new Map(names.map(name => {
  const file = join(schemaDirectory, schemaLocation(name).file)
  return [name, JSON.parse(readFileSync(file, 'utf8'))]
}))

export function validateAdobe(name, records) {
  const validator = new Validator(schemas.get(name), '2020-12', false)
  for (const [key, dependency] of schemas)
    if (key !== name) validator.addSchema(dependency)
  for (const [index, record] of records.entries()) {
    const result = validator.validate(record)
    assert.deepEqual(result.errors, [], `${name}[${index}] ${JSON.stringify(result.errors)}`)
  }
}
