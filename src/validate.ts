import { parse, parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import type { ComponentSpec } from './components/define-component.ts'

type Element = DefaultTreeAdapterTypes.Element
type Scope = 'fragment' | 'document'
type Severity = 'error' | 'warning' | 'unknown'
type Location = { line: number, column: number }
type Finding = {
  rule: string
  severity: Severity
  part: string
  attribute?: string
  location: Location
  related?: Location
  message: string
  fix: string
}

const maxHtmlBytes = 64 * 1024
const maxFindings = 50

function attr(node: Element, name: string) {
  return node.attrs.find(a => a.name === name)?.value
}

function location(node?: Element, attribute?: string): Location {
  const start = node?.sourceCodeLocation
  const loc = (attribute && start?.attrs?.[attribute]) || start
  return { line: loc?.startLine ?? 1, column: loc?.startCol ?? 1 }
}

function classes(node: Element) {
  return (attr(node, 'class') ?? '').split(/[\t\n\f\r ]+/)
}

// Index the entire input before resolving references, including IDs outside the
// component. Traversal is iterative so nested components never share ownership.
function index(html: string, scope: Scope, spec: ComponentSpec) {
  const options = { sourceCodeLocationInfo: true }
  const tree = scope === 'document' ? parse(html, options) : parseFragment(html, options)
  const stack = [...tree.childNodes].reverse()
  const nodes: Element[] = []
  const owners = new Map<Element, Element>()
  const ids = new Map<string, Element[]>()
  const labels = new Map<string, Element[]>()
  const fieldsets = new Map<Element, Element>()
  let instances = 0
  while (stack.length) {
    const node = stack.pop()!
    if (!('tagName' in node)) continue
    nodes.push(node)
    const parent = node.parentNode
    if (classes(node).includes(spec.parts.root.selector.slice(1))) {
      instances++
      owners.set(node, node)
    } else if (parent && 'tagName' in parent) {
      const owner = owners.get(parent)
      if (owner) owners.set(node, owner)
    }
    const fieldset = node.tagName === 'fieldset' ? node
      : parent && 'tagName' in parent ? fieldsets.get(parent) : undefined
    if (fieldset) fieldsets.set(node, fieldset)
    const target = attr(node, 'for')
    if (node.tagName === 'label' && target) {
      if (!labels.has(target)) labels.set(target, [])
      labels.get(target)!.push(node)
    }
    const id = attr(node, 'id')
    if (id) {
      if (!ids.has(id)) ids.set(id, [])
      ids.get(id)!.push(node)
    }
    for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i])
  }
  return { nodes, owners, ids, labels, fieldsets, instances }
}

export function validateComponent(spec: ComponentSpec, html: string, scope: Scope = 'fragment') {
  if (!html.trim() || new TextEncoder().encode(html).length > maxHtmlBytes) {
    return { error: 'Supply 1–65536 bytes of nonblank rendered HTML.' }
  }
  const { nodes, owners, ids, labels, fieldsets, instances } = index(html, scope, spec)
  const groups = new Map<Element, { shared?: string, selected?: Element }>()
  const findings: Finding[] = []
  let truncated = false
  let valid: boolean | null = true
  const incomplete = scope === 'fragment' ? 'unknown' : 'error'
  const parts = Object.entries(spec.parts)
  // Parents are visited first. Track position among matching siblings per part.
  const positions = new Map<Element, Map<string, boolean>>()
  const modifiers = Object.entries(spec.variants)
  const matches = (node: Element, part: string) => classes(node).includes(spec.parts[part].selector.slice(1))

  function report(node: Element | undefined, part: string, rule: string, message: string, fix: string,
    severity: Severity = 'error', attribute?: string, related?: Element) {
    if (severity === 'error') valid = false
    if (severity === 'unknown' && valid === true) valid = null
    if (findings.length >= maxFindings) {
      truncated = true
      return
    }
    findings.push({
      rule: `${spec.name}.${rule}`, severity, part, attribute,
      location: location(node, attribute), related: related && location(related, 'id'),
      message, fix,
    })
  }

  if (!instances) {
    report(undefined, 'root', 'parts.root.required', 'No component root found.',
      `Include the complete ${spec.parts.root.selector} element.`, incomplete)
  }

  for (const node of nodes) {
    const tokens = classes(node)
    for (const [variant, modifier] of modifiers) {
      const present = modifier.attribute !== undefined
        ? attr(node, modifier.attribute) !== undefined
        : tokens.includes(modifier.class)
      if (modifier.sharedWith && tokens.includes(modifier.sharedWith.slice(1))) continue
      if (present && !matches(node, modifier.part)) {
        report(node, modifier.part, `variants.${variant}.part`, 'Modifier is on the wrong element.',
          `Apply ${modifier.class ?? modifier.attribute} to ${spec.parts[modifier.part].selector}.`)
      }
    }

    for (const [part, definition] of parts) {
      if (definition.external || (definition.withinRoot && !owners.has(node))) continue
      if (!tokens.includes(definition.selector.slice(1))) continue
      const path = `parts.${part}`
      const isLast = positions.get(node)?.get(part)
      const parent = node.parentNode
      if (definition.parent && (!parent || !('tagName' in parent) || !matches(parent, definition.parent))) {
        const outside = !parent || !('tagName' in parent)
        report(node, part, path + '.parent', 'Unexpected or missing parent.',
          `Place ${definition.selector} inside ${spec.parts[definition.parent].selector}.`,
          outside ? incomplete : 'error')
      }
      if (definition.elements && !definition.elements.includes(node.tagName)) {
        report(node, part, path + '.elements', 'Unexpected element.',
          `Use one of: ${definition.elements.join(', ')}.`)
      }
      for (const [childName, child] of parts) {
        if (child.parent !== part) continue
        const children = node.childNodes.filter((el): el is Element => 'tagName' in el && matches(el, childName))
        children.forEach((el, i) => {
          if (!positions.has(el)) positions.set(el, new Map())
          positions.get(el)!.set(childName, i === children.length - 1)
        })
        const required = child.required || (child.requiredExceptLast && isLast === false)
        if (required && !children.length) {
          report(node, childName, `parts.${childName}.required`, 'Missing required child.',
            `Add ${child.selector} inside ${definition.selector}.`)
        }
        if (child.multiple === false && children.length > 1) {
          report(node, childName, `parts.${childName}.multiple`, 'Unexpected repeated child.',
            `Use one ${child.selector} per ${definition.selector}.`)
        }
      }

      if (definition.group) checkGroup(node, part, definition.group)
      checkAttributes(node, part, isLast)
    }
  }
  return { component: spec.name, scope, instances, valid, findings, truncated, manualChecks: spec.review }

  function checkGroup(node: Element, part: string, group: NonNullable<ComponentSpec['parts'][string]['group']>) {
    const fieldset = fieldsets.get(node)
    const path = `parts.${part}.group`
    if (!fieldset) {
      report(node, part, path + '.ancestor', `Missing ${group.ancestor}.`, `Include the ${group.ancestor} around this question.`, incomplete)
      return
    }
    if (!groups.has(fieldset)) {
      groups.set(fieldset, {})
      if (!fieldset.childNodes.some(el => 'tagName' in el && el.tagName === group.caption)) {
        report(fieldset, part, path + '.caption', 'Missing group caption.', `Add a ${group.caption} describing the question.`)
      }
    }
    const state = groups.get(fieldset)!
    const value = attr(node, group.shared)
    if (value && state.shared && value !== state.shared) {
      report(node, part, path + '.shared', 'Options use different names.', 'Use one name per question.', 'error', group.shared)
    }
    if (value) state.shared ??= value
    if (attr(node, group.exclusive) !== undefined) {
      if (state.selected) report(node, part, path + '.exclusive', 'Multiple initial selections.',
        `Keep ${group.exclusive} on at most one option.`, 'error', group.exclusive, state.selected)
      state.selected ??= node
    }
  }

  function checkAttributes(node: Element, part: string, isLast?: boolean) {
    const definition = spec.parts[part]
    const path = `parts.${part}`
    for (const [name, requirement] of Object.entries(definition.attributes ?? {})) {
      if (requirement.on && !requirement.on.includes(node.tagName)) continue
      if (requirement.alternative && attr(node, requirement.alternative)?.trim()) continue
      const value = attr(node, name)
      const finding = (check: string, message: string, fix: string, severity: Severity = 'error', related?: Element) =>
        report(node, part, `${path}.attributes.${name}.${check}`, message, fix, severity, name, related)
      if (requirement.position === 'last' && !isLast) {
        if (isLast === false && value && value !== 'false') {
          finding('position', 'Attribute marks an earlier item.', `Move ${name} to the final ${definition.selector}.`)
        }
        continue
      }
      if (requirement.type === 'idrefs') {
        const target = requirement.requiredTarget
        const required = target && classes(node).includes(target.whenClass)
        let found = false
        let unresolved = false
        for (const id of (value ?? '').split(/[\t\n\f\r ]+/).filter(Boolean)) {
          const matchesId = ids.get(id) ?? []
          if (matchesId.length !== 1) {
            unresolved = true
            finding('references', matchesId.length ? 'Ambiguous description ID.' : 'Missing description ID.',
              'Reference a unique description ID for each token.', matchesId.length ? 'error' : incomplete)
          } else if (target && matches(matchesId[0], target.part)) found = true
        }
        if (required && !found && !unresolved) {
          finding('requiredTarget', 'Missing error association.', `Include the ID of ${spec.parts[target.part].selector} in ${name}.`)
        }
        continue
      }
      if (value === undefined || (requirement.required && !value.trim())) {
        if (requirement.required) finding('required', `Missing or empty ${name}.`,
          requirement.description ?? `Set ${name} to ${requirement.value ?? requirement.values?.join(' or ') ?? 'a unique ID'}.`)
        continue
      }
      if (requirement.value && value.toLowerCase() !== requirement.value) {
        finding('value', `Incorrect ${name}.`, `Set ${name}="${requirement.value}".`)
      }
      if (requirement.values && !requirement.values.includes(value)) {
        finding('values', `Invalid ${name}.`, `Use ${requirement.values.join(' or ')}.`)
      }
      if (requirement.type === 'presence' && value === 'false') {
        finding('type', `${name} is enabled even with value "false".`, 'Omit the attribute if you intended to disable it.', 'warning')
      }
      if (requirement.unique && /[\t\n\f\r ]/.test(value)) {
        finding('unique', 'ID contains whitespace.', 'Use an ID without spaces and update matching references.')
      }
      const targets = ids.get(value) ?? []
      if (requirement.unique && targets.length > 1) {
        const other = targets[0] === node ? targets[1] : targets[0]
        finding('unique', 'Duplicate ID.', 'Give each instance a distinct ID and update the matching reference.', 'error', other)
      }
      const label = requirement.labelledBy
      if (label && !labels.get(value)?.some(el => matches(el, label))) {
        finding('labelledBy', 'No matching label.', `Add a label with ${spec.parts[label].selector} and match its for to this ID.`, incomplete)
      }
      if (!requirement.references) continue
      const targetPart = requirement.references.split('.')[0]
      const fix = requirement.description ?? `Reference one ${spec.parts[targetPart].selector} by ID.`
      if (!targets.length) {
        finding('references', 'No matching ID in the supplied HTML.',
          scope === 'fragment' ? 'Include the target or check the full document.' : fix, incomplete)
      } else if (targets.length > 1) {
        finding('references', 'Multiple elements share the referenced ID.', 'Make IDs unique and update this reference.')
      } else if (!matches(targets[0], targetPart)) {
        finding('references', 'ID points to the wrong part.', fix, 'error', targets[0])
      } else if (owners.get(node) !== owners.get(targets[0])) {
        finding('references', 'Target belongs to a different component instance.', fix, 'error', targets[0])
      }
    }
  }
}
