import { mkdirSync, writeFileSync } from 'node:fs'
import { fakeText } from '@tanstack/ai/testing'
import { connect, evaluate } from './runner.mjs'

const fixtures = [
  {
    id: 'v2-time-picker', prompt: 'What is the default interval between Time picker choices?',
    calls: [['get_component', { component: 'time-picker' }]], outcomes: ['retrieved'],
    response: '30 minutes.',
  },
  {
    id: 'v2-radio-recovery', prompt: 'Find the Radio buttons declaration.',
    calls: [['get_component', { component: 'radio-buttons' }], ['get_component', { component: 'radio' }]],
    outcomes: ['rejected', 'retrieved'], response: 'The component ID is radio.',
  },
]

export async function runV2(endpoint, directory = '.eval-results/v2') {
  const mcp = await connect(endpoint, 'v2')
  try {
    const started = new Date().toISOString()
    const path = `${directory}/${started.replaceAll(':', '-')}.json`
    const results = []
    for (const fixture of fixtures) {
      const adapter = fakeText()
      const steps = fixture.calls.map(([name, input]) => ({ toolCalls: [{ name, input }] }))
      adapter.setResponses([...steps, { text: fixture.response }])
      // Let the scripted negative probe reach the Worker through TanStack's input validator.
      const tools = mcp.tools.map(tool => {
        const inputSchema = structuredClone(tool.inputSchema)
        fixture.outcomes.forEach((outcome, index) => {
          if (outcome === 'rejected') inputSchema.properties.component.enum.push(fixture.calls[index][1].component)
        })
        return { ...tool, inputSchema }
      })
      results.push(await evaluate(fixture, adapter, { ...mcp, tools }))
    }
    const report = {
      version: 1, dataset: 'uswds-mcp-v2', model: 'scripted', started,
      endpoint: mcp.endpoint, tools: mcp.tools.map(tool => tool.name), results,
    }
    mkdirSync(directory, { recursive: true })
    writeFileSync(path, JSON.stringify(report, null, 2) + '\n')
    return { path, report }
  } finally {
    await mcp.close()
  }
}

if (import.meta.main) {
  const { path, report } = await runV2(process.env.EVAL_MCP_URL)
  console.log(`${report.endpoint} • ${path}`)
  for (const result of report.results) {
    console.log(result.id, result.calls.map(call => call.outcome), result.failures)
    if (result.failures.length) process.exitCode = 1
  }
}
