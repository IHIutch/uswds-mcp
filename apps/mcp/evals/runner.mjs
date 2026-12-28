import { Validator } from '@cfworker/json-schema'
import { chat, maxIterations } from '@tanstack/ai'
import { createMCPClient } from '@tanstack/ai-mcp'
import { createServer } from 'vite'
import { isDeepStrictEqual } from 'node:util'
import { checkV2Catalog, lookupEvidence } from './catalog-v2.mjs'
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

export async function connect(endpoint, version = 'v1') {
  const v2 = version === 'v2'
  let server, client
  async function close() {
    try { await client?.close() } finally { await server?.close() }
  }
  try {
    if (!endpoint) {
      server = await createServer({ mode: 'test', server: { port: 0 }, logLevel: 'error' })
      await server.listen()
      endpoint = new URL(v2 ? '/mcp/v2' : '/mcp', server.resolvedUrls.local[0]).href
    }
    if (v2 && !URL.canParse(endpoint)) throw new Error('Invalid v2 endpoint URL')
    const url = v2 ? new URL(endpoint) : undefined
    let tools
    try {
      client = await createMCPClient({ transport: { type: 'http', url: endpoint } })
      tools = await client.tools()
    } catch (error) {
      if (!v2) throw error
      // SDK error causes can contain the complete configured URL.
      throw new Error(`Failed to discover v2 tools at ${url.origin}${url.pathname}`)
    }
    if (v2) {
      checkV2Catalog(tools)
      return {
        tools, instructions: client.instructions, close, endpoint: url.origin + url.pathname,
        lookup: (input, signal) => client.callTool('get_component', input, { signal }),
      }
    }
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
  // Match the proposed assignment and its destination in the same clause.
  const assignment = /\baria-controls\s*(?:=|(?:to|of|with (?:the )?value)\s+)\s*(?:"help"|'help'|help\b(?![-\w]))/g
  const normalized = text.replaceAll('CONTROL_FIX', '').replace(assignment, 'CONTROL_FIX')
  if (/\baria-controls\s*=/i.test(normalized)) return false
  return normalized.split(/[.!?;]/).some(clause => {
    if (!clause.includes('CONTROL_FIX')) return false
    if (/\b(?:not|never|don't|avoid|instead of|rather than)\b/i.test(clause.split('CONTROL_FIX')[0])) return false
    if (/<button\s[^>]*\bCONTROL_FIX[\s>]/i.test(clause)) return true
    const action = /\b(?:add|set|use|put|give|assign|include)\b/i
    const destination = /\b(?:to|on|for) (?:the |your )?(?:accordion )?(?:trigger|button)\b/i
    const [before, after] = clause.split('CONTROL_FIX')
    if (action.test(before) && /^\s*(?:to|on|for)\b/i.test(after)) return after.trim().search(destination) === 0
    if (destination.test(before) && action.test(before)) return true
    return /\b(?:button|trigger)(?:'s)?\s+(?:needs? |requires? )?$/i.test(before)
      && (action.test(before) || /\b(?:needs?|requires?)\s+$/i.test(before))
  })
}

export function score(fixture, calls, answer, findingRules) {
  const failures = []
  let index = 0
  const optional = new Set(fixture.optional)
  let previousTurn
  for (const { name, input, turn, outcome } of calls) {
    const expected = fixture.calls[index]
    if (expected?.[0] === name) {
      if (turn !== undefined && previousTurn === turn) failures.push('Expected separate model steps')
      previousTurn = turn
      const [, args, wanted] = expected
      if (wanted) {
        if (!isDeepStrictEqual(input, args)) failures.push('Expected exact lookup arguments')
        if (outcome !== wanted) failures.push(`Expected ${wanted} for ${name}, got ${outcome}`)
      } else {
        for (const [key, value] of Object.entries(args)) {
          if (input?.[key] !== value) failures.push(`Wrong ${name}.${key}`)
        }
      }
      index++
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
  const result = await runAgent(fixture, adapter, mcp)
  result.failures.push(...score(fixture, result.calls, result.answer, result.findingRules))
  return result
}

export async function runAgent(fixture, adapter, mcp, settings) {
  const calls = []
  const failures = []
  const findingRules = fixture.correction ? [] : undefined
  let answer = ''
  const usage = []
  const models = []
  let error
  let tokens = 0
  let turn = 1
  const evidence = new Map()
  let executed = 0
  let finishReason
  // Simulate the acknowledgment locally. Never forward a write, even in positive cases.
  const tools = mcp.tools.map(tool => ({
    ...tool,
    async execute(input, context) {
      if (settings && executed >= settings.maxCalls) {
        evidence.set(context.toolCallId, { outcome: 'limit' })
        return 'Tool budget exhausted'
      }
      executed++
      if (tool.name === 'send_feedback' && fixture.calls.some(([name]) => name === tool.name)) {
        if (!reportSchema.safeParse(input).success) {
          failures.push('Invalid feedback fields')
          return 'Invalid feedback'
        }
        return JSON.stringify({ accepted: true, message: 'Feedback recorded. Continue the task with the available tools.' })
      }
      if (mcp.lookup && tool.name === 'get_component' && tool.metadata?.mcp?.annotations?.readOnlyHint === true) {
        try {
          const result = await mcp.lookup(input, context.abortSignal)
          const record = lookupEvidence(input, result)
          evidence.set(context.toolCallId, record)
          return record.declaration ?? record.outcome
        } catch {
          evidence.set(context.toolCallId, { outcome: 'error' })
          return 'Lookup failed'
        }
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
  const timer = setTimeout(() => controller.abort(), settings?.timeoutMs ?? 90_000)
  try {
    const stream = chat({
      threadId: crypto.randomUUID(), adapter, tools, abortController: controller,
      agentLoopStrategy: maxIterations(settings?.turns ?? 4),
      systemPrompts: settings?.systemPrompts ?? ['Answer concisely. Use the available tools when relevant.', mcp.instructions].filter(Boolean),
      messages: [{ role: 'user', content: fixture.prompt }],
      modelOptions: settings ? { ...settings.modelOptions, prompt_cache_key: crypto.randomUUID() } : { store: false, max_output_tokens: 1500 },
    })
    // Count attempts, including calls rejected by schema validation before execution.
    const byId = new Map()
    for await (const event of stream) {
      // The loop emits a synthetic finish after the last tool result at the turn limit.
      if (settings && (event.type === 'RUN_ERROR' || event.type === 'RUN_FINISHED')
          && (!event.metadata?.tanstack?.loopStopped || event.usage)) {
        const model = event.metadata?.tanstack?.model ?? event.model ?? null
        models.push(model)
        usage.push(event.usage ?? null)
        if (model && model !== adapter.model) error = 'model mismatch'
      }
      if (event.type === 'RUN_ERROR') throw new Error(event.message)
      if (event.type === 'TOOL_CALL_START') {
        const call = { id: event.toolCallId, turn, name: event.toolCallName, args: '' }
        byId.set(event.toolCallId, call)
        calls.push(call)
        answer = ''
      }
      if (event.type === 'TOOL_CALL_ARGS') byId.get(event.toolCallId).args += event.delta
      if (settings && event.type === 'TOOL_CALL_RESULT') {
        byId.get(event.toolCallId).result = event.content
      }
      if (event.type === 'TEXT_MESSAGE_START') answer = ''
      if (event.type === 'TEXT_MESSAGE_CONTENT') answer += event.delta
      if (event.type === 'RUN_FINISHED') {
        finishReason = event.finishReason ?? event.metadata?.tanstack?.finishReason
        if (finishReason === 'length' || finishReason === 'content_filter') {
          failures.push(`Incomplete model response: ${finishReason}`)
        }
        tokens += event.usage?.totalTokens ?? 0
        if (error) break
        turn++
      }
    }
    controller.signal.throwIfAborted()
  } catch (cause) {
    if (!settings) throw cause
    error ??= controller.signal.aborted ? 'timeout' : 'agent error'
  } finally {
    clearTimeout(timer)
  }
  if (finishReason !== 'stop') failures.push(`Expected a completed answer, got ${finishReason}`)
  if (executed !== calls.length) failures.push('Tool call rejected before execution')
  const trace = calls.map(({ id, name, args, turn, result }) => {
    const record = evidence.get(id)
    const details = settings ? {
      outcome: record?.outcome ?? 'rejected',
      resultBytes: result == null ? null : Buffer.byteLength(result),
      ...(record?.declaration ? {} : { result }),
    } : {}
    try {
      return { turn, name, input: JSON.parse(args || '{}'), ...details, ...record }
    } catch {
      failures.push(`Malformed arguments: ${name}`)
      return { turn, name, input: args, ...details }
    }
  })
  if (settings) {
    if (trace.some(call => ['invalid', 'error'].includes(call.outcome))) error = 'lookup error'
    const completeUsage = usage.length && usage.every(u => Number.isFinite(u?.totalTokens))
    return {
      calls: trace, answer, finishReason: finishReason ?? null, models, usage, error,
      tokens: completeUsage ? usage.reduce((sum, u) => sum + u.totalTokens, 0) : null, elapsedMs: Math.round(performance.now() - start),
    }
  }
  return { id: fixture.id, prompt: fixture.prompt, calls: trace, answer, findingRules, failures, finishReason, tokens, elapsedMs: Math.round(performance.now() - start) }
}
