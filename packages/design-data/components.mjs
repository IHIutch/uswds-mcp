import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { schemas, validateAdobe } from './scripts/adobe-schemas.mjs'
import { accordionExtensions } from './scripts/html-binding.mjs'

const directory = new URL('./components/', import.meta.url)
const files = readdirSync(directory).filter(file => file.endsWith('.json')).sort()

export const components = Object.fromEntries(
  files.map(file => {
    const component = JSON.parse(readFileSync(new URL(file, directory), 'utf8'))
    assert.equal(file, `${component.name}.json`)
    assert.equal(component.$id, 'https://uswds-mcp.com/design-data/components/' + file)
    assert.equal(component.$schema, schemas.get('component').$id)
    if (component.name !== 'accordion') assert.ok(!('$extensions' in component), file)
    return [component.name, component]
  }),
)

const declarations = Object.values(components)
validateAdobe('component', declarations)
validateAdobe('state-declaration', declarations.flatMap(component => component.states ?? []))
validateAdobe('anatomy-part', declarations.flatMap(component => component.anatomy ?? []))

accordionExtensions(components.accordion).parse(components.accordion.$extensions)
