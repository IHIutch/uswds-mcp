import { accordion } from '#markup/accordion'
import { alert } from '#markup/alert'
import { banner } from '#markup/banner'
import { breadcrumb } from '#markup/breadcrumb'
import { button } from '#markup/button'
import { card } from '#markup/card'
import { checkbox } from '#markup/checkbox'
import { modal } from '#markup/modal'
import { radio } from '#markup/radio'
import { textInput } from '#markup/text-input'

export type { ComponentSpec, Evidence } from '#markup/define-component'

export const specs = { accordion, alert, checkbox, button, breadcrumb, card, 'text-input': textInput, radio, banner, modal }
