import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const allowed = {
  v1: ['list_components', 'list_examples', 'get_example', 'get_component_api', 'styling_guide', 'validate_component'],
  v2: ['get_component'],
}

async function connect(client, url, arm) {
  await client.connect(new StreamableHTTPClientTransport(url))
  const { tools } = await client.listTools()
  return allowed[arm].map(name => {
    const tool = tools.find(item => item.name === name)
    if (!tool?.annotations?.readOnlyHint) throw new Error('Missing read-only tool ' + name)
    return { type: 'function', function: { name, description: tool.description, parameters: tool.inputSchema } }
  })
}

async function trial(model, complete, system, prompt, arm, client, tools) {
  const messages = [{ role: 'system', content: system }, { role: 'user', content: prompt }]
  const calls = []
  const usage = []
  const start = performance.now()
  const signal = AbortSignal.timeout(90_000)
  for (let turn = 1; turn <= 4; turn++) {
    const response = await complete({
      model, messages, store: false, reasoning_effort: 'none', max_completion_tokens: 1500,
      ...(tools && turn < 4 && { tools, parallel_tool_calls: false }),
    }, signal)
    usage.push(response.usage)
    const { message, finish_reason: finish } = response.choices[0]
    if (!message.tool_calls?.length) {
      return { answer: message.content ?? '', finish, calls, usage, elapsedMs: Math.round(performance.now() - start) }
    }
    if (turn === 4 || message.tool_calls.length !== 1) throw new Error('Unexpected tool call count')
    messages.push(message)
    const call = message.tool_calls[0]
    const { name, arguments: args } = call.function
    if (!allowed[arm]?.includes(name)) throw new Error('Blocked tool ' + name)
    const input = JSON.parse(args)
    const result = await client.callTool({ name, arguments: input }, undefined, { signal })
    const output = result.content[0].text
    calls.push({ name, input, output, isError: !!result.isError })
    messages.push({ role: 'tool', tool_call_id: call.id, content: output })
  }
}

export async function compare({ suite, model, complete, record, repetitions = suite.repetitions, saved = [], replay = false }) {
  const { system, tasks, score, explicitV2System } = suite
  // Start with the control so even a one-row checkpoint identifies the schedule.
  const arms = explicitV2System ? ['v2-explicit', 'none', 'v1', 'v2'] : ['none', 'v1', 'v2']
  const systemFor = arm => arm === 'v2-explicit' ? explicitV2System : system
  const { default: promptfoo } = await import('promptfoo')
  const server = replay ? null : await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
  const clients = {}
  const tools = {}
  let browser
  try {
    await server?.listen()
    for (const arm of replay ? [] : ['v1', 'v2']) {
      clients[arm] = new Client({ name: 'uswds-' + suite.name + '-eval', version: '1' })
      const url = new URL(arm === 'v1' ? '/mcp' : '/mcp/v2', server.resolvedUrls.local[0])
      tools[arm] = await connect(clients[arm], url, arm)
    }
    browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
    const tests = []
    for (let i = 0; i < repetitions; i++) {
      for (const [index, task] of Object.keys(tasks).entries()) {
        for (let j = 0; j < arms.length; j++) {
          const arm = arms[(i + j + index) % arms.length]
          tests.push({ description: `${task} / ${i + 1} / ${arm}`, vars: { task, arm, repetition: i + 1, request: tasks[task] } })
        }
      }
    }
    if (saved.length > tests.length || (replay && saved.length !== tests.length)) {
      throw new Error('Invalid saved trial count')
    }
    for (const [index, row] of saved.entries()) {
      const { task, arm, repetition, request } = tests[index].vars
      if (row.task !== task || row.arm !== arm || row.repetition !== repetition || row.prompt !== request ||
          row.system !== systemFor(arm) || row.model !== model || row.reasoning !== 'none') {
        throw new Error('Saved schedule, model or prompt differs')
      }
    }
    let failure
    async function generate(prompt, { vars }) {
      if (failure) return { error: 'Stopped after infrastructure failure' }
      try {
        const { task, arm, repetition } = vars
        const previous = saved.find(row => row.task === task && row.arm === arm && row.repetition === repetition)
        const endpoint = arm === 'v2-explicit' ? 'v2' : arm
        const instruction = systemFor(arm)
        const result = previous ?? await trial(model, complete, instruction, prompt, endpoint, clients[endpoint], tools[endpoint])
        const assessment = await score(browser, task, result)
        const { answer, finish, calls, usage, elapsedMs } = result
        const tokens = usage.reduce((total, u) => total + u.total_tokens, 0)
        const row = {
          answer, finish, calls, usage, elapsedMs, model, reasoning: 'none', browser: browser.version(), task, arm, repetition, system: instruction, prompt,
          tokens, ...assessment,
        }
        record(row)
        return {
          output: answer || '(empty)', tokenUsage: { total: tokens },
          metadata: { ...assessment, toolCalls: calls, elapsedMs },
        }
      } catch (error) {
        failure = error
        return { error: error.message }
      }
    }
    const run = await promptfoo.evaluate({
      description: 'USWDS ' + suite.name + (explicitV2System ? ' with explicit v2 control' : ' with optional MCP access') + ' — ' + model,
      prompts: ['{{request}}'], providers: [generate], tests,
      defaultTest: { assert: [{ type: 'javascript', value: (output, { providerResponse }) => {
        const { failures } = providerResponse.metadata
        const pass = failures.length === 0
        return { pass, score: Number(pass), reason: pass ? 'Checks passed' : failures.join(', ') }
      } }] },
      writeLatestResults: model !== 'scripted',
    }, { cache: false, maxConcurrency: 1, showProgressBar: false })
    if (failure) throw failure
    const summary = await run.toEvaluateSummary()
    if (summary.stats.errors || summary.results.length !== tests.length) throw new Error('Incomplete Promptfoo run')
    return summary
  } finally {
    await Promise.allSettled([...Object.values(clients).map(client => client.close()), browser?.close()])
    await server?.close()
  }
}
