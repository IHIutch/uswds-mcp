import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { schemas, validateAdobe } from './scripts/adobe-schemas.mjs'

export const components = Object.fromEntries(
  globSync('components/*.json', { cwd: import.meta.dirname }).sort().map(file => {
    const component = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
    assert.equal(file, `components/${component.name}.json`)
    assert.equal(component.$id, 'https://uswds-mcp.com/design-data/' + file)
    assert.equal(component.$schema, schemas.get('component').$id)
    assert.ok(!('$extensions' in component), file)
    return [component.name, component]
  }),
)

const declarations = Object.values(components)
validateAdobe('component', declarations)
validateAdobe('state-declaration', declarations.flatMap(component => component.states ?? []))
validateAdobe('anatomy-part', declarations.flatMap(component => component.anatomy ?? []))
