import { parse, parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import type { ComponentSpec, Evidence } from './components/define-component.ts'

type Element = DefaultTreeAdapterTypes.Element
type Scope = 'fragment' | 'document'
type Severity = 'error' | 'warning' | 'unknown'
type Location = { line: number, column: number }
type Finding = {
  rule: string
  severity: Severity
  part: string
  attribute?: string
  relatedGuidance: 'accessibility' | 'usage'
  location: Location
  related?: Location
  evidence: Evidence
  impact: string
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

// Attribute-specific consequences take priority over shared structural ones.
function impactOf(rule: string, part: string, attribute?: string) {
  if (rule.startsWith('variants.')) return 'The intended appearance or behavior may not apply to this part.'
  if (rule.endsWith('.orphan')) return 'Users may have no way to reveal this panel.'
  if (rule.endsWith('.labelledBy')) return 'The input may lack an accessible name and clicking the label may not focus it.'
  if (rule.endsWith('.unique')) return 'Controls and labels may resolve to the wrong element.'
  if (rule.endsWith('.exclusive')) return 'The browser can discard an initial selection.'
  if (rule.endsWith('.shared')) return 'Users may be able to select more than one answer for the question.'
  if (rule.includes('.group.')) return 'Users may miss which question these options answer.'
  if (attribute === 'aria-describedby') return 'Assistive technology may miss instructions or an error message.'
  if (attribute === 'aria-current') return 'The current page may be misidentified in the navigation trail.'
  if (attribute === 'aria-expanded') return 'The announced disclosure state may disagree with the visible content.'
  if (attribute === 'aria-label' || attribute === 'aria-labelledby') return 'The accessible name may be missing or incorrect.'
  if (attribute === 'href') return 'The destination may be unreachable by keyboard.'
  if (attribute === 'id') return 'An associated control or label may not find its target.'
  if (attribute === 'type') return 'The browser may give the control different keyboard or form behavior.'
  if (attribute === 'name' || attribute === 'value') return 'The form may submit an unintended answer.'
  if (attribute) return `The browser may apply an unintended state for ${attribute}.`
  if (part === 'root') return 'The component cannot be identified for a complete check.'
  if (part === 'trigger') return 'Users may be unable to open the associated content.'
  if (part === 'close') return 'Users may have no keyboard-accessible way to dismiss the dialog.'
  if (part === 'heading' || part === 'title') return 'The heading hierarchy used for page navigation may be incomplete.'
  if (rule.endsWith('.elements')) return `The ${part} may lose its expected native semantics or keyboard behavior.`
  return `USWDS styles or scripts may not find the expected ${part} in this structure.`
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
  const composed = new Set<Element>()
  const host = spec.parts.root.composedBy
  let instances = 0
  while (stack.length) {
    const node = stack.pop()!
    if (!('tagName' in node)) continue
    const parent = node.parentNode
    const root = classes(node).includes(spec.parts.root.selector.slice(1))
    // A composed root belongs to its host's specification. Keep indexing IDs.
    if (host && parent && 'tagName' in parent &&
      (root ? classes(parent).includes(host.slice(1)) : composed.has(parent))) {
      composed.add(node)
    } else nodes.push(node)
    if (root && !composed.has(node)) {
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
  const markupBytes = new TextEncoder().encode(html).length
  const failureReason = !html.trim() ? 'blank_markup' as const
    : markupBytes > maxHtmlBytes ? 'markup_too_large' as const : undefined
  if (failureReason) {
    return { error: 'Supply 1–65536 bytes of nonblank rendered HTML.', markupBytes, failureReason }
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
  const matches = (node: Element, part: string, tokens?: string[]) => {
    const selector = spec.parts[part].selector
    return selector.startsWith('[')
      ? attr(node, selector.slice(1, -1)) !== undefined
      : (tokens ?? classes(node)).includes(selector.slice(1))
  }
  // Required parts without a direct parent can be descendants or external openers.
  const requiredParts = parts.filter(([part, def]) => part !== 'root' && def.required && !def.parent)
  const presentParts = new Map<Element, Set<string>>()
  // Only specifications that opt in require a one-to-one sibling relationship.
  const paired = parts.flatMap(([trigger, part]) => Object.entries(part.attributes ?? {})
    .flatMap(([attribute, rule]) => rule.pairedAfterParent && rule.references
      ? [{ trigger, attribute, heading: part.parent, target: rule.references.split('.')[0] }] : []))
  const nextSibling = new Map<Element, Element>()
  const controlCount = new Map<Element, number>()
  if (paired.length) {
    // Count references before diagnosing order. The correctly paired trigger can
    // appear after another heading targeting the same panel.
    for (const [node, owner] of owners) {
      for (const pair of paired) {
        if (!matches(node, pair.trigger)) continue
        const targets = ids.get(attr(node, pair.attribute) ?? '')
        if (targets?.length !== 1 || owners.get(targets[0]) !== owner) continue
        controlCount.set(targets[0], (controlCount.get(targets[0]) ?? 0) + 1)
      }
      if (node !== owner) continue
      let previous: Element | undefined
      for (const child of owner.childNodes) {
        if (!('tagName' in child)) continue
        if (previous) nextSibling.set(previous, child)
        previous = child
      }
    }
  }

  function report(node: Element | undefined, part: string, rule: string, message: string, fix: string,
    severity: Severity = 'error', attribute?: string, related?: Element) {
    if (severity === 'error') valid = false
    if (severity === 'unknown' && valid === true) valid = null
    if (findings.length >= maxFindings) {
      truncated = true
      return
    }
    const requirement = attribute ? spec.parts[part].attributes?.[attribute] : undefined
    const evidence = rule.startsWith('variants.') ? spec.variants[rule.split('.')[1]].evidence
      : rule.endsWith('.pairing') ? 'template' : requirement?.evidence
    findings.push({
      evidence: evidence ?? spec.parts[part].evidence ?? 'template',
      impact: severity === 'unknown' ? 'The supplied fragment is insufficient to verify this relationship.'
        : requirement?.impact ?? impactOf(rule, part, attribute),
      rule: `${spec.name}.${rule}`, severity, part, attribute,
      relatedGuidance: attribute?.startsWith('aria-') || attribute === 'id' || attribute === 'for'
        ? 'accessibility' : 'usage',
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
      if (definition.external) continue
      if (!matches(node, part, tokens)) continue
      if (definition.withinRoot && !owners.has(node)) continue
      const path = `parts.${part}`
      if (definition.required && !definition.parent && part !== 'root') {
        const owner = owners.get(node)
        if (owner && definition.withinRoot) markPresent(owner, part)
      }
      for (const token of definition.classes ?? []) {
        if (!tokens.includes(token)) report(node, part, path + '.classes', 'Missing companion class.', `Add ${token} to ${definition.selector}.`)
      }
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
            `Add ${child.selector} inside ${definition.selector}.`,
            paired.some(pair => pair.target === childName || pair.heading === childName) ? incomplete : 'error')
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
  for (const { target } of paired) {
    for (const node of nodes) {
      if (!matches(node, target) || !owners.has(node) || controlCount.has(node)) continue
      report(node, target, `parts.${target}.orphan`, 'No matching trigger controls this panel. It may be unreachable.',
        'Include the preceding heading and set its trigger to control this panel ID.', incomplete, 'id')
    }
  }
  if (requiredParts.length) {
    for (const [node, owner] of owners) {
      if (node !== owner) continue
      for (const [part, def] of requiredParts) {
        if (presentParts.get(node)?.has(part)) continue
        report(node, part, `parts.${part}.required`, 'Missing required part.',
          def.withinRoot ? `Include ${def.selector} inside the root.` : `Include ${def.selector} referencing this root ID.`,
          def.withinRoot ? 'error' : incomplete)
      }
    }
  }
  return { component: spec.name, scope, instances, valid, findings, truncated, guidance: spec.guidance, manualChecks: spec.review, markupBytes }

  function markPresent(owner: Element, part: string) {
    if (!presentParts.has(owner)) presentParts.set(owner, new Set())
    presentParts.get(owner)!.add(part)
  }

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
      if (requirement.type === 'idrefs' && (!requirement.required || value?.trim())) {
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
      if (label) {
        const alternative = requirement.alternativeLabel
        const extraClass = alternative && attr(node, 'type')?.toLowerCase() === alternative.inputType
          ? alternative.class : undefined
        const linked = labels.get(value)?.some(el => matches(el, label) || (extraClass && classes(el).includes(extraClass)))
        if (!linked) {
          const selector = spec.parts[label].selector + (extraClass ? ' or .' + extraClass : '')
          finding('labelledBy', 'No matching label.', `Add a label with ${selector} and match its for to this ID.`, incomplete)
        }
      }
      if (!requirement.references) continue
      const targetPart = requirement.references.split('.')[0]
      const parent = node.parentNode
      const sibling = requirement.pairedAfterParent && parent && 'tagName' in parent ? nextSibling.get(parent) : undefined
      const expected = sibling && matches(sibling, targetPart) ? sibling : undefined
      const fix = expected && ids.get(attr(expected, 'id') ?? '')?.length === 1
        ? `Set ${name} to the ID of the panel on line ${location(expected, 'id').line}, without #.`
        : requirement.description ?? `Reference one ${spec.parts[targetPart].selector} by ID.`
      if (!targets.length) {
        finding('references', 'No matching ID in the supplied HTML.',
          scope === 'fragment' ? 'Include the target or check the full document.' : fix, incomplete)
      } else if (targets.length > 1) {
        finding('references', 'Multiple elements share the referenced ID.', 'Make IDs unique and update this reference.')
      } else if (!matches(targets[0], targetPart)) {
        finding('references', 'ID points to the wrong part.', fix, 'error', targets[0])
      } else if (targetPart === 'root') {
        markPresent(targets[0], part)
      } else if (owners.get(node) !== owners.get(targets[0])) {
        finding('references', 'Target belongs to a different component instance.', fix, 'error', targets[0])
      } else if (requirement.pairedAfterParent && owners.has(node)) {
        const reused = (controlCount.get(targets[0]) ?? 0) > 1
        if (expected !== targets[0]) {
          finding('pairing', reused ? 'Two triggers control the same panel.' : 'The trigger does not control the panel following its heading.',
            fix, reused || expected ? 'error' : incomplete, expected ?? targets[0])
        }
      }
    }
  }
}
