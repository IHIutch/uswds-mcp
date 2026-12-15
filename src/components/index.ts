import catalog from '../catalog.json' with { type: 'json' }
import { accordion } from './accordion.ts'
import { alert } from './alert.ts'
import { checkbox } from './checkbox.ts'
import { button } from './button.ts'
import { breadcrumb } from './breadcrumb.ts'
import { textInput } from './text-input.ts'
import { radio } from './radio.ts'
import { banner } from './banner.ts'
import { modal } from './modal.ts'
import { card } from './card.ts'

export const version = catalog.version
export const source = `https://github.com/uswds/uswds/blob/v${version}/`

const specs = { accordion, alert, checkbox, button, breadcrumb, card, 'text-input': textInput, radio, banner, modal }
export const components = Object.values(specs).map(({ name, description }) => ({ id: name, description }))

export function lookup(name: string) {
  if (!Object.hasOwn(specs, name)) return
  const id = name as keyof typeof specs
  const spec = specs[id]
  const record = catalog.components[id]
  const choices = record.examples.map(({ id, description }) => ({ id, description }))
  return { spec, ...record, choices }
}
