import { PostHogMCP, type PostHogMCPOptions } from '@posthog/mcp'
import type { FeedbackEvent } from './feedback.ts'
import catalog from './catalog.json' with { type: 'json' }

export interface AnalyticsEnv {
  POSTHOG_PROJECT_TOKEN?: string
  POSTHOG_REGION?: string
  MCP_SERVER_BUILD?: string
}

const feedbackTypes = {
  missing: 'missing_capability',
  broken: 'issue',
  confusing: 'issue',
  idea: 'other',
  praise: 'praise',
} as const

export type AnalyticsInput = { context?: string, llm_model?: string }
export type CallMetadata = AnalyticsInput & { clientModel?: unknown }

// h3-mcp shares metadata across concurrent legacy batch entries. Only the
// modern transport guarantees one RPC message per event.
export function clientModel(request?: { era?: string, meta?: Record<string, unknown> }) {
  if (request?.era !== 'modern') return
  const turn = request.meta?.['x-codex-turn-metadata']
  return turn && typeof turn === 'object' && 'model' in turn ? turn.model : undefined
}

// Accept short task descriptions only. The SDK also scrubs free text before dispatch.
function safeIntent(value?: string) {
  const intent = value?.trim()
  if (!intent || intent.length > 160 || !/^[\p{L}\p{N} ,.'’()-]+$/u.test(intent)) return
  const task = intent.replace(/\b(?:design|color|spacing|theme|typography|font|size|uswds)[ -]tokens?\b/gi, '')
  if (/\b(?:password|passwd|token|secret|credential|authorization|bearer|api[ -]?key|ssn|sk-|ghp-|phc-)/i.test(task)) return
  if (/\d(?:[\s().-]*\d){3}/.test(intent)) return
  return intent
}

function modelId(value: unknown) {
  if (typeof value !== 'string') return
  const model = value.trim()
  if (!/^[a-z][a-z0-9._-]{0,79}$/i.test(model) || /^(?:unknown$|sk-|gh[pousr]_|phc_|secret|token|password|AKIA)/i.test(model)) return
  return model
}

// Each Worker call owns its queue. Never share request state or client identity.
export async function capture(config: AnalyticsEnv, event: FeedbackEvent | {
  toolName: string, component?: string, isError: boolean
}, metadata: CallMetadata = {}) {
  const token = config.POSTHOG_PROJECT_TOKEN
  if (!token) {
    if ('kind' in event) console.info(event)
    return
  }
  const options: PostHogMCPOptions = {
    host: config.POSTHOG_REGION === 'eu' ? 'https://eu.i.posthog.com' : 'https://us.i.posthog.com',
    serverBuild: config.MCP_SERVER_BUILD,
    disableGeoip: true, captureModel: true, enableConversationId: false,
    enableExceptionAutocapture: false, captureErrorMessages: false,
    // The SDK infers duration from timestamps, but Worker clocks freeze during CPU work.
    beforeSend(message) {
      delete message.properties?.$mcp_duration_ms
      return message
    },
    fetchRetryCount: 0, requestTimeout: 2000,
  }
  const client = new PostHogMCP(token, options)
  const reported = modelId(metadata.clientModel)
  const model = {
    llmModel: reported ?? modelId(metadata.llm_model),
    llmModelSource: reported ? 'client_metadata' as const : 'self_reported' as const,
  }
  const properties = { uswdsVersion: catalog.version }
  if ('kind' in event) {
    const { kind, topic, toolName, component, impact } = event
    client.captureFeedback({ ...model, properties, report: {
      feedbackType: feedbackTypes[kind],
      summary: [kind, topic, component, impact].filter(value => value !== 'unspecified').join(' / '),
      toolName: toolName === 'unspecified' ? undefined : toolName,
      extras: { kind, topic, component, impact }, raw: {},
    } })
  } else {
    const { toolName, isError, component } = event
    client.captureToolCall({ ...model, intent: safeIntent(metadata.context), toolName, isError, properties: {
      ...properties, component: component && catalog.feedbackComponents.includes(component) ? component : undefined,
    } })
  }
  await client.shutdown(2500)
}
