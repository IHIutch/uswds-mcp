// Semantic checks supplement the extension schema. Browser adapters own the actual assertions.
export function checkReferences(component) {
  const { items, checks, scenarios, evidence, mappings, core, settingBindings } = component.$extensions['com.uswds-mcp']
  const ids = new Set()
  for (const { id, source } of [...checks, ...scenarios]) {
    if (ids.has(id)) throw new Error('Duplicate ID ' + id)
    ids.add(id)
    if (!Object.hasOwn(evidence, source)) throw new Error(id + ' has unknown source ' + source)
  }
  for (const { id, verification } of checks) {
    if (verification === 'browser' && !['accordion.association', 'accordion.expanded'].includes(id))
      throw new Error('No browser assertion for ' + id)
  }
  const parts = new Set(component.anatomy.map(part => part.name))
  for (const { name, contains = [] } of component.anatomy) {
    if (!Object.hasOwn(core.parts, name)) throw new Error('Missing Core part ' + name)
    for (const child of contains) {
      if (!parts.has(child) || core.parts[child]?.parent !== name) throw new Error('Invalid child ' + child)
    }
  }
  for (const setting of Object.values(settingBindings)) {
    if (!parts.has(setting.part)) throw new Error('Unknown setting part ' + setting.part)
  }
  const implementations = new Set(component.implementations.map(row => row.implementation))
  for (const mapping of Object.values(mappings)) {
    if (!implementations.delete(mapping.implementation)) throw new Error('Unknown or repeated implementation ' + mapping.implementation)
    for (const source of mapping.sources) {
      if (!Object.hasOwn(evidence, source)) throw new Error(mapping.label + ' has unknown source ' + source)
    }
  }
  if (implementations.size) throw new Error('Unmapped implementation')
  if (component.options.allowMultiple.default !== false) throw new Error('Expected single expansion by default')
  for (const { id, given, steps } of scenarios) {
    if (!steps.length && id !== 'accordion.initial-state') throw new Error(id + ' needs at least one action')
    function checkItem(item) {
      if (!items.includes(item)) throw new Error(id + ' has unknown item ' + item)
    }
    function checkOpen(open) {
      open.forEach(checkItem)
      if (!given.allowMultiple && open.length > 1) throw new Error(id + ' allows only one open item')
    }
    checkOpen(given.open)
    let focus = given.focus
    if (focus) checkItem(focus)
    for (const step of steps) {
      checkItem(step.target)
      checkOpen(step.expectOpen)
      if (step.action !== 'click' && (focus !== step.target || !step.expectFocus))
        throw new Error(id + ' needs a focused keyboard target and expected focus')
      focus = step.expectFocus
      if (focus) checkItem(focus)
    }
  }
  // Stable coverage names promise specific inputs. Expected outcomes belong to the cases.
  const [a, b] = items
  function requireCase(name, action, targets, open = [], multiple) {
    const scenario = scenarios.find(s => s.id === 'accordion.' + name)
    if (!scenario || scenario.given.allowMultiple !== multiple
      || scenario.given.open.join() !== open.join() || scenario.steps.length !== targets.length
      || scenario.steps.some((step, i) => step.action !== action || step.target !== targets[i]))
      throw new Error('Missing or mislabeled accordion.' + name)
  }
  requireCase('initial-state', null, [], [b])
  requireCase('single-expansion', 'click', [a, b])
  requireCase('multiple-expansion', 'click', [a, b], [], true)
  requireCase('click-toggle', 'click', [a, a])
  requireCase('enter', 'Enter', [a, a])
  requireCase('space', 'Space', [a, a])
  requireCase('close-one', 'click', [a], [a, b], true)
  requireCase('close-last', 'click', [b], [b])
}
