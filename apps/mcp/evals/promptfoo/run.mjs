import assert from 'node:assert/strict'
import { components } from 'uswds-design-data/components'
import { withLookup } from './lookup.mjs'

process.env.PROMPTFOO_DISABLE_TELEMETRY = '1'
process.env.PROMPTFOO_DISABLE_UPDATE = '1'
const { default: promptfoo } = await import('promptfoo')

await withLookup(async ({ call }) => {
  const cases = Object.keys(components).map(component => ({
    name: component, args: { component }, expected: components[component],
  }))
  cases.push(
    { name: 'unknown component', args: { component: 'unknown' } },
    { name: 'missing component', args: {} },
    { name: 'wrong component type', args: { component: 42 } },
    { name: 'extra argument', args: { component: 'button', variant: 'secondary' } },
  )

  const run = await promptfoo.evaluate({
    description: 'USWDS design declarations over MCP',
    prompts: ['{{name}}'],
    tests: cases.map(({ name }) => ({ description: name, vars: { name } })),
    providers: [async name => {
      const { args, expected } = cases.find(entry => entry.name === name)
      try {
        const response = await call({ view: 'declaration', ...args })
        if (expected) {
          assert.ok(!response.isError, 'Expected a successful declaration lookup')
          const data = response.structuredContent
          assert.deepEqual(data?.declaration, expected)
          assert.deepEqual(JSON.parse(response.content[0].text), data)
        } else {
          assert.equal(response.isError, true, 'Expected a tool error')
          assert.equal(response.structuredContent?.declaration, undefined)
          assert.ok(response.content.some(item => item.type === 'text' && item.text.trim()))
        }
        return { output: 'pass' }
      } catch (error) {
        return { error: error.message }
      }
    }],
    defaultTest: { assert: [{ type: 'equals', value: 'pass' }] },
    writeLatestResults: false,
  }, { cache: false, showProgressBar: false })
  const summary = await run.toEvaluateSummary()
  for (const result of summary.results.filter(result => !result.success)) {
    console.error(result.testCase.description, result.error)
  }
  console.log(`Promptfoo declaration checks: ${summary.stats.successes}/${cases.length} passed`)
  if (summary.stats.successes !== cases.length) process.exitCode = 1
})
