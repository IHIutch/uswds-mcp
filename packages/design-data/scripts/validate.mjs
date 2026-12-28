import { Validator } from '@cfworker/json-schema'
import schema from '../accordion.schema.json' with { type: 'json' }
import { checkReferences } from '../contract.mjs'
import { relationships, tokens } from '../dataset.mjs'
import { resolveSettings } from '../resolve.mjs'

const validator = new Validator(schema, '7', false)

export function validate(component) {
  const result = validator.validate(component.$extensions['com.uswds-mcp'])
  if (!result.valid)
    throw new Error(result.errors.map(e => e.instanceLocation + ' ' + e.error).join('\n'))
  checkReferences(component)
  return resolveSettings(component, tokens, relationships)
}
