import catalog from '../catalog.json' with { type: 'json' }
import { specs } from 'uswds-design-data/markup'

export const version = catalog.version
export const source = `https://github.com/uswds/uswds/blob/v${version}/`

export const components = Object.values(specs).map(({ name, description }) => ({ id: name, description }))

export function lookup(name: string) {
  if (!Object.hasOwn(specs, name)) return
  const id = name as keyof typeof specs
  const record = catalog.components[id]
  const requirements = 'requirements' in record ? record.requirements : undefined
  const choices = record.examples.map(({ id, description }) => ({ id, description }))
  return { ...record, spec: specs[id], requirements, choices }
}
