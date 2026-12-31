import assert from 'node:assert/strict'
import { components } from 'uswds-design-data/components'

export function declaration(output, { providerResponse, vars }) {
  const { component } = vars.args
  const { isError, content, structuredContent: data } = providerResponse.raw
  assert.ok(!isError, 'Expected a successful get_component response')
  assert.equal(content.length, 1)
  assert.equal(content[0].type, 'text')
  assert.deepEqual(data, components[component], 'Expected the plain design data declaration')
  assert.deepEqual(JSON.parse(content[0].text), data, 'Text and structuredContent disagree')

  for (const type of ['purpose', 'guideline', 'accessibility']) {
    assert.ok(data.documentBlocks.some(block => block.type === type && block.content.trim()), `Missing ${type} guidance`)
  }
  if (component === 'typography' || component === 'data-visualizations') {
    assert.equal(data.implementations, undefined)
    assert.equal(data.anatomy, undefined)
  } else {
    assert.ok(data.implementations.some(item => item.platform === 'web' && item.package === '@uswds/uswds'))
    assert.ok(data.anatomy.length > 0)
  }

  // Keep the examples in the design data guide answerable even if the source JSON changes.
  if (component === 'button') {
    assert.ok(data.options.variant.values.some(item => item.value === 'secondary'))
    assert.ok(data.slots.some(slot => slot.name === 'label' && slot.part === 'label'))
  }
  if (component === 'accordion') {
    assert.ok(data.anatomy.find(part => part.name === 'heading').contains.includes('trigger'))
    assert.equal(data.anatomy.find(part => part.name === 'trigger').required, true)
  }
  if (component === 'time-picker') {
    assert.equal(data.options.step.default, 30)
    assert.equal(data.options.step.minimum, 1)
  }
  return true
}

export function invalid(output, { providerResponse, vars }) {
  const { isError, content, structuredContent } = providerResponse.raw
  assert.equal(isError, true, 'Expected an MCP tool error')
  assert.equal(structuredContent, undefined)
  const field = 'variant' in vars.args ? 'variant' : 'component'
  assert.ok(content.some(item => item.type === 'text' && item.text.includes(field)), `Error should identify ${field}`)
  return true
}
