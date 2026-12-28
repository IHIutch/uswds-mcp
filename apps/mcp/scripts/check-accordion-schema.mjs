import assert from 'node:assert/strict'
import { schemas, validateAdobe } from 'uswds-design-data/validate-adobe'
import declaration from '../docs/public/design-data/accordion.json' with { type: 'json' }

assert.equal(declaration.$schema, schemas.get('component').$id)
validateAdobe('component', [declaration])
console.log(`Verified ${declaration.name} against the installed Adobe component schema`)
