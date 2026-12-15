import { decodeSessionId, MCP_SESSION_HEADER, PostHogMCP, type PostHogMCPOptions } from '@posthog/mcp'
import type { H3Event } from 'h3'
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
export type CallMetadata = AnalyticsInput & { request?: Pick<H3Event, 'req' | 'context'> }

declare module 'h3' {
  interface H3EventContext {
    isSingleLegacyCall?: () => Promise<boolean>
  }
}

export async function withLegacyCallCheck<T>(event: H3Event, handle: (event: H3Event) => T) {
  if (event.req.method !== 'POST' || event.req.headers.has('mcp-method')) return handle(event)

  // Legacy dispatch consumes the body before calling tools. Keep a copy in
  // case analytics needs to distinguish a single call from a batch.
  const request = event.req.clone()
  let singleCall: Promise<boolean> | undefined
  event.context.isSingleLegacyCall = () => singleCall ??= request.json().then(
    body => !Array.isArray(body),
    () => false,
  )
  try {
    return await handle(event)
  } finally {
    if (!request.bodyUsed) void request.body?.cancel().catch(() => undefined)
  }
}

function metadataModel(meta?: Record<string, unknown>) {
  const turn = meta?.['x-codex-turn-metadata']
  return turn && typeof turn === 'object' && 'model' in turn ? modelId(turn.model) : undefined
}

async function clientModel(request: CallMetadata['request']) {
  const mcp = request?.context.mcp
  const reported = metadataModel(mcp?.meta)
  if (mcp?.era !== 'legacy' || !reported || !request) return reported

  // H3 shares context across legacy batch entries. Use metadata only when
  // the body belongs to a single call. H3 has already enforced the body limit.
  return await request.context.isSingleLegacyCall?.() ? reported : undefined
}

function clientFields(request: CallMetadata['request']) {
  const headers = request?.req.headers
  const mcp = request?.context.mcp
  const legacy = mcp?.era === 'legacy' ? decodeSessionId(headers?.get(MCP_SESSION_HEADER) ?? undefined) : null
  return {
    clientUserAgent: headers?.get('user-agent') ?? undefined,
    vendorClient: headers?.get('x-anthropic-client') ?? undefined,
    properties: {
      // PostHogMCP 1.15 accepts clientName and clientVersion directly only on initialize events.
      $mcp_client_name: (mcp?.clientInfo?.name ?? legacy?.clientName)?.trim().slice(0, 128) || undefined,
      $mcp_client_version: (mcp?.clientInfo?.version ?? legacy?.clientVersion)?.trim().slice(0, 128) || undefined,
    },
  }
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
  if (model.length > 80 || !/^[a-z][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*)?$/i.test(model)) return
  if (/(?:^|\/)(?:unknown$|sk-|gh[pousr]_|phc_|secret|token|password|AKIA)/i.test(model)) return
  return model
}

export type ToolOutcome = { markupBytes?: number } & (
  | { failureReason: 'unknown_component' | 'unknown_example' | 'blank_markup' | 'markup_too_large' | 'internal_error' }
  | { valid: boolean | null, instances: number, findingRules: string[], findingsTruncated: boolean }
)

type ToolUsage = {
  toolName: string
  component?: string
  exampleId?: string
  scope?: 'fragment' | 'document'
  isError: boolean
  outcome?: ToolOutcome
}

function lookupId(value?: string) {
  if (value === undefined) return
  // Catalog IDs are short lowercase slugs. Exclude free text, long numeric
  // runs, and common credential labels even when they resemble a slug.
  if (value.length > 64 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value) ||
      /\d{4}|(?:^|-)(?:secret|token|password|credential|bearer|api-key)(?:-|$)|^(?:sk-|ghp-|phc-)/.test(value)) {
    return '[redacted]'
  }
  return value
}

// Each Worker call owns its queue. Never share request state or client identity.
export async function capture(config: AnalyticsEnv, event: FeedbackEvent | ToolUsage, metadata: CallMetadata = {}) {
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
  const { properties: identity, ...transport } = clientFields(metadata.request)
  const reported = await clientModel(metadata.request)
  const model = {
    llmModel: reported ?? modelId(metadata.llm_model),
    llmModelSource: reported ? 'client_metadata' as const : 'self_reported' as const,
  }
  const properties = { ...identity, uswdsVersion: catalog.version }
  if ('kind' in event) {
    const { kind, topic, toolName, component, impact } = event
    client.captureFeedback({ ...transport, ...model, properties, report: {
      feedbackType: feedbackTypes[kind],
      summary: [kind, topic, component, impact].filter(value => value !== 'unspecified').join(' / '),
      toolName: toolName === 'unspecified' ? undefined : toolName,
      extras: { kind, topic, component, impact }, raw: {},
    } })
  } else {
    const { toolName, isError, component, exampleId, scope, outcome } = event
    const { markupBytes, ...response } = outcome ?? {}
    const knownComponent = component && catalog.feedbackComponents.includes(component) ? component : undefined
    const parameters = {
      component: knownComponent ?? lookupId(component),
      exampleId: lookupId(exampleId),
      scope,
      markupBytes,
    }
    const failureReason = outcome && 'failureReason' in outcome ? outcome.failureReason : undefined
    client.captureToolCall({
      ...transport, ...model, intent: safeIntent(metadata.context), toolName, isError,
      errorType: failureReason,
      parameters: Object.values(parameters).some(value => value !== undefined) ? parameters : undefined,
      response: outcome ? response : undefined,
      properties: { ...properties, component: knownComponent },
    })
  }
  await client.shutdown(2500)
}
