type Attribute<Part extends string> = {
  description?: string
  required?: boolean
  on?: readonly string[]
  alternative?: string
  position?: 'last'
  type?: 'presence'
  value?: string
  values?: readonly string[]
  references?: `${Part}.id`
  unique?: boolean
}

type PartSpec<Part extends string> = {
  selector: string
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
  variants: Record<string, { part: NoInfer<Part>, description?: string } & (
    | { class: string, attribute?: never }
    | { attribute: string, class?: never }
  )>
  javascript: { required: boolean }
  behavior?: Record<string, string>
  setup: readonly string[]
  styling?: { icon: string }
  review: readonly string[]
}

// Infer part names from the keys alone so a typo in a reference is an error.
export function defineComponent<const Part extends string>(spec: ComponentSpec<Part>) {
  return spec
}
