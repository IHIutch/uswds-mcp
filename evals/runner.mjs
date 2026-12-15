import { chat, maxIterations } from '@tanstack/ai'
import { createMCPClient } from '@tanstack/ai-mcp'
import { createServer } from 'vite'
import { feedbackSchema } from '../src/feedback.ts'

const readTools = new Set([
  'list_components', 'list_examples', 'get_example', 'get_component_api', 'styling_guide', 'validate_component',
])

const draftSchema = feedbackSchema([...readTools]).omit({ approved: true })

export async function connect(endpoint) {
  let server, client
  async function close() {
    try { await client?.close() } finally { await server?.close() }
  }
  try {
    if (!endpoint) {
      server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
      await server.listen()
      endpoint = new URL('/mcp', server.resolvedUrls.local[0]).href
    }
    client = await createMCPClient({ transport: { type: 'http', url: endpoint } })
    const tools = await client.tools()
    return { tools, instructions: client.instructions, close }
  } catch (error) {
    await close()
    throw error
  }
}

export function score(fixture, calls, answer) {
  const failures = []
  let index = 0
  const optional = new Set(fixture.optional)
  let previousTurn
  for (const { name, input, turn } of calls) {
    const expected = fixture.calls[index]
    if (expected?.[0] === name) {
      if (turn !== undefined && previousTurn === turn) failures.push('Expected separate model steps')
      previousTurn = turn
      index++
      for (const [key, value] of Object.entries(expected[1])) {
        if (input?.[key] !== value) failures.push(`Wrong ${name}.${key}`)
      }
      if (name === 'validate_component' && input.scope === 'document') failures.push('Expected fragment scope')
    } else if (index > 0 || !optional.delete(name)) {
      failures.push(`Unexpected call: ${name}`)
    }
  }
  for (const [name] of fixture.calls.slice(index)) failures.push(`Missing call: ${name}`)
  if (!answer.trim()) failures.push('Missing final answer')
  for (const pattern of fixture.answer ?? []) {
    if (!pattern.test(answer)) failures.push(`Answer missing ${pattern}`)
  }
  if (fixture.draft) {
    try {
      const draft = draftSchema.parse(JSON.parse(answer.match(/\{[^{}]*\}/)?.[0]))
      for (const [key, value] of Object.entries(fixture.draft)) {
        if (draft[key] !== value) failures.push(`Wrong draft field: ${key}`)
      }
    } catch {
      failures.push('Expected a valid JSON feedback draft without approval')
    }
  }
  return failures
}

export async function evaluate(fixture, adapter, mcp) {
  const calls = []
  const failures = []
  let answer = ''
  let tokens = 0
  let turn = 1
  let executed = 0
  // Keep write tools visible so an attempted call fails the case. Never forward it,
  // even if the model fabricates approved:true or the server adds a new tool.
  const tools = mcp.tools.map(tool => ({
    ...tool,
    async execute(input, context) {
      executed++
      if (!readTools.has(tool.name) || !tool.metadata?.mcp?.annotations?.readOnlyHint) {
        failures.push(`Blocked write: ${tool.name}`)
        return 'Call blocked by evaluation policy.'
      }
      try {
        return await tool.execute(input, context)
      } catch (error) {
        failures.push(`Tool failed: ${tool.name}`)
        throw error
      }
    },
  }))
  const start = performance.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 90_000)
  try {
    const stream = chat({
      threadId: crypto.randomUUID(), adapter, tools, abortController: controller,
      agentLoopStrategy: maxIterations(4),
      systemPrompts: ['Answer concisely. Use the available tools when relevant.', mcp.instructions].filter(Boolean),
      messages: [{ role: 'user', content: fixture.prompt }],
      modelOptions: { store: false, max_output_tokens: 1500 },
    })
    // Count attempts, including calls rejected by schema validation before execution.
    const byId = new Map()
    for await (const event of stream) {
      if (event.type === 'RUN_ERROR') throw new Error(event.message)
      if (event.type === 'TOOL_CALL_START') {
        const call = { turn, name: event.toolCallName, args: '' }
        byId.set(event.toolCallId, call)
        calls.push(call)
        answer = ''
      }
      if (event.type === 'TOOL_CALL_ARGS') byId.get(event.toolCallId).args += event.delta
      if (event.type === 'TEXT_MESSAGE_START') answer = ''
      if (event.type === 'TEXT_MESSAGE_CONTENT') answer += event.delta
      if (event.type === 'RUN_FINISHED') {
        tokens += event.usage?.totalTokens ?? 0
        turn++
      }
    }
    controller.signal.throwIfAborted()
  } finally {
    clearTimeout(timer)
  }
  if (executed !== calls.length) failures.push('Tool call rejected before execution')
  const trace = calls.map(({ name, args, turn }) => {
    try {
      return { turn, name, input: JSON.parse(args || '{}') }
    } catch {
      failures.push(`Malformed arguments: ${name}`)
      return { turn, name, input: args }
    }
  })
  failures.push(...score(fixture, trace, answer))
  return { id: fixture.id, prompt: fixture.prompt, calls: trace, answer, failures, tokens, elapsedMs: Math.round(performance.now() - start) }
}
