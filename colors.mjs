// The current USWDS catalog contains unconditional RGB primitives and semantic aliases.
// Reject unsupported contexts rather than silently picking a cascade winner.
const typeRoot = 'https://opensource.adobe.com/spectrum-design-data/schemas/token-types/'

export function registerId(ids, uuid) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid))
    throw new Error('Invalid UUID ' + uuid)
  if (ids.has(uuid)) throw new Error('Duplicate UUID ' + uuid)
  ids.add(uuid)
}

export function resolveColors(tokens, ids = new Set()) {
  const index = new Map()
  const keys = new Set()
  const names = new Set()
  if (!tokens.length) throw new Error('Empty color catalog')
  for (const token of tokens) {
    const { uuid, name, tokenTier, $schema } = token
    registerId(ids, uuid)
    const { legacyKey, ...fields } = name
    if (!/^[a-z][a-z0-9-]*$/.test(legacyKey ?? '') || keys.has(legacyKey))
      throw new Error('Invalid or duplicate Sass key ' + legacyKey)
    keys.add(legacyKey)
    const identity = JSON.stringify(Object.entries(fields).sort())
    if (names.has(identity)) throw new Error('Duplicate color name ' + identity)
    names.add(identity)
    const alias = '$ref' in token
    const allowed = alias ? ['property', 'colorRole', 'qualifier'] : ['property', 'colorFamily', 'scaleIndex']
    if (fields.property !== 'color' || Object.keys(fields).some(key => !allowed.includes(key))
      || alias === ('value' in token) || tokenTier !== (alias ? 'semantic' : 'primitive')
      || $schema !== typeRoot + (alias ? 'alias.json' : 'color.json'))
      throw new Error('Unsupported color declaration ' + legacyKey)
    index.set(uuid, token)
  }

  const resolved = new Map()
  const visiting = new Set()
  function visit(uuid) {
    if (resolved.has(uuid)) return resolved.get(uuid)
    const token = index.get(uuid)
    if (!token) throw new Error('Unknown color reference ' + uuid)
    const key = token.name.legacyKey
    if (visiting.has(uuid)) throw new Error('Circular color alias at ' + key)
    visiting.add(uuid)
    let result
    if ('$ref' in token) {
      const target = visit(token.$ref)
      result = { tokenPath: [key, ...target.tokenPath], resolvedValue: target.resolvedValue }
    } else {
      const rgb = /^rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)$/.exec(token.value)?.slice(1).map(Number)
      if (!rgb || rgb.some(channel => channel > 255)) throw new Error('Invalid RGB color ' + key)
      result = { tokenPath: [key], resolvedValue: '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('') }
    }
    visiting.delete(uuid)
    resolved.set(uuid, result)
    return result
  }
  for (const uuid of index.keys()) visit(uuid)
  return resolved
}

// Each supported Sass color binding must have one relationship matching its full scope.
export function resolveSettings(component, tokens, relationships) {
  const { settingBindings, core } = component.$extensions['com.uswds-mcp']
  const ids = new Set()
  const colors = resolveColors(tokens, ids)
  const parts = new Set(component.anatomy.map(part => part.name))
  const states = new Set(component.states.map(state => state.name))
  if (states.size !== component.states.length || states.size !== Object.keys(core.stateBindings).length
    || [...states].some(name => !Object.hasOwn(core.stateBindings, name)))
    throw new Error('State declarations do not match Core state bindings')
  const settings = new Map()
  for (const record of relationships) {
    registerId(ids, record.uuid)
    const { scope, $ref } = record
    const setting = record.$extensions?.['com.uswds-mcp']?.setting
    const binding = settingBindings[setting]
    if (binding?.kind !== 'color' || !binding.attribute || settings.has(setting))
      throw new Error('Unknown or duplicate color setting ' + setting)
    if (scope.component !== component.name || !parts.has(scope.part) || scope.part !== binding.part
      || scope.property !== 'color' || scope.attribute !== binding.attribute
      || Object.keys(scope).some(key => !['component', 'part', 'property', 'attribute', 'options'].includes(key)))
      throw new Error('Invalid relationship scope for ' + setting)
    const options = scope.options ?? {}
    if (Object.keys(options).length !== Object.keys(binding.when ?? {}).length
      || Object.entries(options).some(([key, value]) =>
        component.options[key]?.type !== 'boolean' || typeof value !== 'boolean' || binding.when?.[key] !== value))
      throw new Error('Invalid relationship options for ' + setting)
    const color = colors.get($ref)
    if (!color || color.tokenPath.length < 2 || 'value' in record)
      throw new Error('Expected a theme alias for ' + setting)
    settings.set(setting, color)
  }
  for (const [key, binding] of Object.entries(settingBindings)) {
    if (binding.attribute && !settings.has(key)) throw new Error('Missing relationship for ' + key)
  }
  return settings
}
