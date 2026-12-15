import catalog from '../catalog.json' with { type: 'json' }
import { accordion } from './accordion.js'
import { alert } from './alert.js'
import { checkbox } from './checkbox.js'
import { button } from './button.js'
import { breadcrumb } from './breadcrumb.js'
import { textInput } from './text-input.js'
import { radio } from './radio.js'
import { banner } from './banner.js'
import { modal } from './modal.js'
import { card } from './card.js'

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
