export type Evidence = 'template' | 'behavior' | 'toggle' | 'links' | 'tile'

type Attribute<Part extends string> = {
  description?: string
  required?: boolean
  on?: readonly string[]
  alternative?: string
  position?: 'last'
  type?: 'presence' | 'idrefs'
  labelledBy?: Part
  alternativeLabel?: { inputType: string, class: string }
  requiredTarget?: { whenClass: string, part: Part }
  value?: string
  values?: readonly string[]
  references?: `${Part}.id`
  unique?: boolean
  pairedAfterParent?: boolean
  evidence?: Evidence
  impact?: string
}

type PartSpec<Part extends string> = {
  selector: string
  evidence?: Evidence
  classes?: readonly string[]
  composedBy?: string
  external?: boolean
  withinRoot?: boolean
  group?: { ancestor: 'fieldset', caption: string, shared: string, exclusive: string }
  description?: string
  elements?: readonly string[]
  parent?: Part
  required?: boolean
  requiredExceptLast?: boolean
  multiple?: boolean
  attributes?: Record<string, Attribute<Part>>
}

export type ComponentSpec<Part extends string = string> = {
  name: string
  title: string
  package: string
  description: string
  parts: Record<Part, PartSpec<NoInfer<Part>>> & { root: PartSpec<NoInfer<Part>> }
  variants: Record<string, { part: NoInfer<Part>, description?: string, sharedWith?: string, evidence?: Evidence, option?: string, value?: string | boolean } & (
    | { class: string, attribute?: never }
    | { attribute: string, class?: never }
  )>
  javascript: { required: boolean }
  behavior?: Record<string, string>
  setup: readonly string[]
  styling?: { icon: string }
  review: readonly string[]
  guidance: {
    usage: string
    accessibility: string
    tests: string
    scope: string
  }
}

// Infer part names from the keys alone so a typo in a reference is an error.
export function defineComponent<const Part extends string>(
  spec: Omit<ComponentSpec<Part>, 'guidance'>,
): ComponentSpec<Part> {
  return { ...spec, guidance: componentGuidance(spec.name) }
}

export function componentGuidance(name: string) {
  const slug = name === 'radio' ? 'radio-buttons' : name
  const section = slug === 'banner' ? 'default-banner' : slug
  const page = `https://designsystem.digital.gov/components/${slug}/`
  return {
    usage: page + '#' + section + '-guidance',
    accessibility: page + '#accessibility-' + section,
    tests: page + 'accessibility-tests/',
    scope: 'Current USWDS documentation may differ from the pinned release. Manual checks describe expected outcomes. Static checks cannot certify accessibility.',
  }
}
