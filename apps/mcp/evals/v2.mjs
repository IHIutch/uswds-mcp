import { replayDecisions } from './decisions-v2.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fakeText } from '@tanstack/ai/testing'
import { connect, evaluate } from './runner.mjs'

export const fixtures = [
  {
    id: 'v2-time-picker', targets: ['time-picker'], prompt: 'What is the default interval between Time picker choices?',
    calls: [['get_component', { component: 'time-picker' }, 'retrieved']],
    response: '30 minutes.',
  },
  {
    id: 'v2-radio-recovery', targets: ['radio'], prompt: 'Find the Radio buttons declaration.',
    calls: [
      ['get_component', { component: 'radio-buttons' }, 'rejected'],
      ['get_component', { component: 'radio' }, 'retrieved'],
    ],
    response: 'The component ID is radio.',
  },
]

export function scripted(fixture, condition = 'B') {
  const adapter = fakeText()
  const steps = condition === 'A' ? [] : fixture.calls.map(([name, input]) => ({ toolCalls: [{ name, input }] }))
  adapter.setResponses([...steps, { text: fixture.response }])
  return adapter
}

export async function probeV2(mcp) {
  const results = []
  for (const fixture of fixtures) {
    // Let the scripted negative probe reach the Worker through TanStack's input validator.
    const tools = mcp.tools.map(tool => {
      const inputSchema = structuredClone(tool.inputSchema)
      for (const [, input, outcome] of fixture.calls) {
        if (outcome === 'rejected') inputSchema.properties.component.enum.push(input.component)
      }
      return { ...tool, inputSchema }
    })
    results.push(await evaluate(fixture, scripted(fixture), { ...mcp, tools }))
  }
  return results
}

export async function runV2(endpoint, directory = '.eval-results/v2') {
  const mcp = await connect(endpoint, 'v2')
  try {
    const preflight = await replayDecisions(mcp)
    const started = new Date().toISOString()
    const path = `${directory}/${started.replaceAll(':', '-')}.json`
    const results = await probeV2(mcp)
    const report = {
      version: 1, dataset: 'uswds-mcp-v2', model: 'scripted', started,
      endpoint: mcp.endpoint, tools: mcp.tools.map(tool => tool.name), preflight, results,
    }
    const picker = results.find(result => result.id === 'v2-time-picker')
    if (picker.calls[0]?.declaration?.options?.step?.default !== 30) {
      picker.failures.push('Expected the stock 30-minute default')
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
  for (const { id, eligible, unsupported } of report.preflight) {
    console.log(id, eligible ? 'eligible' : 'unresolved', 'unsupported facts', unsupported)
  }
  for (const result of report.results) {
    console.log(result.id, result.calls.map(call => call.outcome), result.failures)
    if (result.failures.length) process.exitCode = 1
  }
}
