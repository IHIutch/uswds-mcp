// Semantic checks for the authored contract data.
export function checkReferences(component) {
  const { items, checks, scenarios, evidence, mappings, core, settingBindings } = component.$extensions['com.uswds-mcp']
  const ids = new Set()
  for (const { id, source } of [...checks, ...scenarios]) {
    if (ids.has(id)) throw new Error('Duplicate ID ' + id)
    ids.add(id)
    if (!Object.hasOwn(evidence, source)) throw new Error(id + ' has unknown source ' + source)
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
  const [implementation] = component.implementations
  if (component.implementations.length !== 1 || implementation.package !== '@uswds/uswds')
    throw new Error('Expected only the official USWDS package')
  for (const source of mappings.uswds.sources) {
    if (!Object.hasOwn(evidence, source)) throw new Error('Unknown USWDS source ' + source)
  }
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
}
