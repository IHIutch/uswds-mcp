import { z } from 'zod'
import { readdirSync, readFileSync } from 'node:fs'
import { schemas, validateAdobe } from './scripts/adobe-schemas.mjs'
import { htmlExtensions } from './scripts/html-binding.mjs'

const directory = new URL('./components/', import.meta.url)
const files = readdirSync(directory).filter(file => file.endsWith('.json')).sort()

export const components = Object.fromEntries(
  files.map(file => {
    const component = JSON.parse(readFileSync(new URL(file, directory), 'utf8'))
    z.object({
      name: z.literal(file.slice(0, -5)),
      $id: z.literal('https://uswds-mcp.com/design-data/components/' + file),
      $schema: z.literal(schemas.get('component').$id),
    }).parse(component)
    return [component.name, component]
  }),
)

const declarations = Object.values(components)
validateAdobe('component', declarations)
validateAdobe('state-declaration', declarations.flatMap(component => component.states ?? []))
validateAdobe('anatomy-part', declarations.flatMap(component => component.anatomy ?? []))

for (const component of declarations) {
  if (component.$extensions !== undefined) htmlExtensions(component).parse(component.$extensions)
}
