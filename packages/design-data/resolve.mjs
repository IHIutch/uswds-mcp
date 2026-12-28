import { contractOption, contractPart } from './accordion-with-contract.mjs'

// Stock USWDS primitives and semantic aliases are unconditional.
// Reject unsupported contexts rather than silently picking a cascade winner.
const typeRoot = 'https://opensource.adobe.com/spectrum-design-data/schemas/token-types/'

const types = {
  color: { schema: 'color.json', fields: ['property', 'colorRole', 'qualifier', 'colorFamily', 'scaleIndex'] },
  spacing: { schema: 'dimension.json', fields: ['property'], pattern: /^\d+(?:\.\d+)?rem$/ },
  'font-family': { schema: 'font-family.json', fields: ['property', 'family', 'structure'], pattern: /^[\w]+(?: [\w]+)*$/ },
}

function registerId(ids, uuid) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid))
    throw new Error('Invalid UUID ' + uuid)
  if (ids.has(uuid)) throw new Error('Duplicate UUID ' + uuid)
  ids.add(uuid)
}

export function resolveTokens(tokens, ids = new Set()) {
  const index = new Map()
  const keys = new Set()
  const names = new Set()
  if (!tokens.length) throw new Error('Empty token catalog')
  for (const token of tokens) {
    const { uuid, name, tokenTier, $schema } = token
    registerId(ids, uuid)
    const { legacyKey, ...fields } = name
    if (!/^[a-z0-9][a-z0-9-]*$/.test(legacyKey ?? '') || keys.has(legacyKey))
      throw new Error('Invalid or duplicate Sass key ' + legacyKey)
    keys.add(legacyKey)
    const identity = JSON.stringify(Object.entries(fields).sort())
    if (names.has(identity)) throw new Error('Duplicate token name ' + identity)
    names.add(identity)
    const alias = '$ref' in token
    const spec = types[fields.property]
    if (!Object.hasOwn(types, fields.property) || Object.keys(fields).some(key => !spec.fields.includes(key))
      || alias === ('value' in token) || tokenTier !== (alias ? 'semantic' : 'primitive')
      || $schema !== typeRoot + (alias ? 'alias.json' : spec.schema))
      throw new Error('Unsupported token declaration ' + legacyKey)
    index.set(uuid, token)
  }

  const resolved = new Map()
  const visiting = new Set()
  function visit(uuid) {
    if (resolved.has(uuid)) return resolved.get(uuid)
    const token = index.get(uuid)
    if (!token) throw new Error('Unknown token reference ' + uuid)
    const key = token.name.legacyKey
    if (visiting.has(uuid)) throw new Error('Circular token alias at ' + key)
    visiting.add(uuid)
    let result
    if ('$ref' in token) {
      const target = visit(token.$ref)
      if (index.get(token.$ref).name.property !== token.name.property)
        throw new Error('Incompatible alias target for ' + key)
      result = { tokenPath: [key, ...target.tokenPath], resolvedValue: target.resolvedValue }
    } else if (token.name.property === 'color') {
      const rgb = /^rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)$/.exec(token.value)?.slice(1).map(Number)
      if (typeof token.value !== 'string' || !rgb || rgb.some(channel => channel > 255)) throw new Error('Invalid RGB color ' + key)
      result = { tokenPath: [key], resolvedValue: '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('') }
    } else {
      if (typeof token.value !== 'string' || !types[token.name.property].pattern.test(token.value))
        throw new Error('Invalid ' + token.name.property + ' value for ' + key)
      result = { tokenPath: [key], resolvedValue: token.value }
    }
    visiting.delete(uuid)
    resolved.set(uuid, result)
    return result
  }
  for (const uuid of index.keys()) visit(uuid)
  return resolved
}

// Each token-backed Sass binding must have one relationship matching its full scope.
export function resolveSettings(component, tokens, relationships) {
  const { settingBindings, core } = component.$extensions['com.uswds-mcp']
  const ids = new Set()
  const resolved = resolveTokens(tokens, ids)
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
    if (!binding?.property || settings.has(setting))
      throw new Error('Unknown or duplicate token setting ' + setting)
    const part = contractPart(scope.part)
    if (scope.component !== component.name || !parts.has(part) || part !== binding.part
      || scope.property !== binding.property || scope.attribute !== binding.attribute
      || Object.keys(scope).some(key => !['component', 'part', 'property', 'attribute', 'options'].includes(key)))
      throw new Error('Invalid relationship scope for ' + setting)
    const options = scope.options ?? {}
    if (Object.keys(options).length !== Object.keys(binding.when ?? {}).length
      || Object.entries(options).some(([name, value]) => {
        const key = contractOption(name)
        return component.options[key]?.type !== 'boolean' || typeof value !== 'boolean' || binding.when?.[key] !== value
      }))
      throw new Error('Invalid relationship options for ' + setting)
    const value = resolved.get($ref)
    const property = { color: 'color', spacing: 'border-width', family: 'font-family' }[binding.kind]
    const tokenType = binding.kind === 'family' ? 'font-family' : binding.kind
    if (!value || 'value' in record || property !== scope.property
      || tokens.find(t => t.uuid === $ref).name.property !== tokenType)
      throw new Error('Invalid token target for ' + setting)
    const expected = binding.kind === 'spacing' ? String(binding.default).replace('.', '')
      : binding.default === 'default' ? 'body-background' : binding.default
    if (value.tokenPath[0] !== expected || (binding.kind !== 'spacing' && value.tokenPath.length < 2))
      throw new Error('Unexpected Sass default for ' + setting)
    settings.set(setting, value)
  }
  for (const [key, binding] of Object.entries(settingBindings)) {
    if (binding.kind === 'position') {
      const options = component.options[binding.option]?.values
      if (!options?.some(option => option.value === binding.default))
        throw new Error('Invalid icon position for ' + key)
    } else if (!settings.has(key)) throw new Error('Missing relationship for ' + key)
  }
  return settings
}
