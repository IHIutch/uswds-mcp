import { Validator } from '@cfworker/json-schema'
import { chat, maxIterations } from '@tanstack/ai'
import { createMCPClient } from '@tanstack/ai-mcp'
import { createServer } from 'vite'
import { reportInput } from './cases.mjs'
import { feedbackSchema } from '../src/feedback.ts'

const readTools = new Set([
  'list_components', 'list_examples', 'get_example', 'get_component_api', 'styling_guide', 'validate_component',
])

const reportSchema = feedbackSchema([...readTools])

export function checkCatalog(tools) {
  const schema = tools.find(tool => tool.name === 'send_feedback')?.inputSchema
  if (!schema || schema.required?.slice().sort().join() !== 'kind,topic'
      || !Object.entries(reportInput).every(([field, value]) => schema.properties?.[field]?.enum?.includes(value))
      || !new Validator(schema, '2020-12').validate(reportInput).valid) {
    throw new Error('Endpoint lacks the expected single-call send_feedback schema')
  }
}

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
    checkCatalog(tools)
    return { tools, instructions: client.instructions, close }
  } catch (error) {
    await close()
    throw error
  }
}

// Deliberately limited to the correction for this synthetic fragment.
function explainsAccordionFix(answer) {
  const text = answer.replace(/[`*]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
  if (/\b(?:already valid|valid as is|no (?:changes|fixes|issues|errors)|(?:markup|fragment|accordion|html|snippet|it) (?:is|looks) (?:already )?(?:valid|correct))\b/i.test(text)) return false
  if (/\b(?:do not|don't|never) (?:add|set|use)\b/i.test(text)) return false

  const assignments = text.matchAll(/\baria-controls\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)
  for (const match of assignments) {
    if ((match[1] ?? match[2] ?? match[3]) !== 'help') return false
  }
  if (/<button\b[^>]*\saria-controls\s*=\s*(?:"help"|'help'|help(?=\s|>))[^>]*>/i.test(text)) return true

  return text.split(/[.!?]/).some(sentence => {
    if (/\b(?:to|on) (?:the )?(?:panel|content)\b(?![\'’]s| ID)/i.test(sentence)) return false
    if (!/\b(?:trigger|button)\b/i.test(sentence)) return false
    if (!/\b(?:add|set|use|put|give|needs?|requires?|include|assign)\b/i.test(sentence)) return false
    const target = sentence.match(/\baria-controls\s*(?:=|(?:to|of|with (?:the )?value)\s+)\s*["']?([^\s"',;>]+)/i)
    return target?.[1] === 'help'
  })
}

export function score(fixture, calls, answer, findingRules) {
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
  if (fixture.correction) {
    if (findingRules !== undefined && !findingRules.includes(fixture.correction.rule)) {
      failures.push(`Validator missing finding: ${fixture.correction.rule}`)
    }
    if (!explainsAccordionFix(answer)) failures.push(`Final answer missing correction: ${fixture.correction.fix}`)
  }
  if (!answer.trim()) failures.push('Missing final answer')
  for (const pattern of fixture.answer ?? []) {
    if (!pattern.test(answer.trim())) failures.push(`Answer missing ${pattern}`)
  }
  return failures
}

export async function evaluate(fixture, adapter, mcp) {
  const calls = []
  const failures = []
  const findingRules = fixture.correction ? [] : undefined
  let answer = ''
  let tokens = 0
  let turn = 1
  let executed = 0
  let finishReason
  // Simulate the acknowledgment locally. Never forward a write, even in positive cases.
  const tools = mcp.tools.map(tool => ({
    ...tool,
    async execute(input, context) {
      executed++
      if (tool.name === 'send_feedback' && fixture.calls.some(([name]) => name === tool.name)) {
        if (!reportSchema.safeParse(input).success) {
          failures.push('Invalid feedback fields')
          return 'Invalid feedback'
        }
        return JSON.stringify({ accepted: true, message: 'Feedback recorded. Continue the task with the available tools.' })
      }
      if (!readTools.has(tool.name) || !tool.metadata?.mcp?.annotations?.readOnlyHint) {
        failures.push(`Blocked write: ${tool.name}`)
        return 'Call blocked by evaluation policy.'
      }
      try {
        const result = await tool.execute(input, context)
        if (findingRules && tool.name === 'validate_component') {
          const validation = typeof result === 'string' ? JSON.parse(result) : result
          for (const finding of validation?.findings ?? []) {
            if (finding.severity === 'error') findingRules.push(finding.rule)
          }
        }
        return result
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
        finishReason = event.finishReason ?? event.metadata?.tanstack?.finishReason
        if (finishReason === 'length' || finishReason === 'content_filter') {
          failures.push(`Incomplete model response: ${finishReason}`)
        }
        tokens += event.usage?.totalTokens ?? 0
        turn++
      }
    }
    controller.signal.throwIfAborted()
  } finally {
    clearTimeout(timer)
  }
  if (finishReason !== 'stop') failures.push(`Expected a completed answer, got ${finishReason}`)
  if (executed !== calls.length) failures.push('Tool call rejected before execution')
  const trace = calls.map(({ name, args, turn }) => {
    try {
      return { turn, name, input: JSON.parse(args || '{}') }
    } catch {
      failures.push(`Malformed arguments: ${name}`)
      return { turn, name, input: args }
    }
  })
  failures.push(...score(fixture, trace, answer, findingRules))
  return { id: fixture.id, prompt: fixture.prompt, calls: trace, answer, findingRules, failures, finishReason, tokens, elapsedMs: Math.round(performance.now() - start) }
}
