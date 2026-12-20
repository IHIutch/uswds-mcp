import { decodeSessionId, MCP_SESSION_HEADER, PostHogMCP } from '@posthog/mcp'
import type { H3Event } from 'h3'
import type { FeedbackEvent } from './feedback.ts'
import catalog from './catalog.json' with { type: 'json' }

export interface AnalyticsEnv {
  POSTHOG_PROJECT_TOKEN?: string
  POSTHOG_REGION?: string
  MCP_SERVER_BUILD?: string
}

export function optedOut(request: Pick<Request, 'url'>) {
  return new URL(request.url).searchParams.getAll('analytics').includes('off')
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

async function clientFields(client: PostHogMCP, toolName: string, { request, context, llm_model }: CallMetadata) {
  const headers = request?.req.headers
  const mcp = request?.context.mcp
  const legacy = mcp?.era === 'legacy' ? decodeSessionId(headers?.get(MCP_SESSION_HEADER)) : null
  const name = mcp?.clientInfo?.name ?? legacy?.clientName
  const version = mcp?.clientInfo?.version ?? legacy?.clientVersion
  const clientUserAgent = headers?.get('user-agent') ?? undefined
  // H3 shares metadata across legacy batch entries. Trust it only on single calls.
  const requestMeta = mcp?.era === 'legacy' && mcp.meta && !await request?.context.isSingleLegacyCall?.()
    ? undefined : mcp?.meta
  const prepared = client.prepareToolCall(toolName, { context, llm_model }, {
    // These two fields are reserved for analytics on every H3 tool.
    originalTool: {}, requestMeta, clientInfo: { name, version },
    headers: { 'user-agent': clientUserAgent }, sessionId: legacy?.sessionId,
  })
  return {
    clientUserAgent, vendorClient: headers?.get('x-anthropic-client') ?? undefined,
    intent: prepared.intent, intentSource: prepared.intentSource,
    llmModel: prepared.llmModel, llmModelSource: prepared.llmModelSource,
    sessionId: prepared.sessionId, sessionSource: prepared.sessionSource,
    properties: {
      // PostHogMCP accepts clientName and clientVersion directly only on initialize events.
      $mcp_client_name: name,
      $mcp_client_version: version,
      uswdsVersion: catalog.version,
    },
  }
}

export type ToolOutcome = { markupBytes?: number } & (
  | { failureReason: 'unknown_component' | 'unknown_example' | 'blank_markup' | 'markup_too_large' | 'internal_error' }
  | { findingRules: string[], findingsTruncated: boolean }
)

export type ToolArguments = {
  component?: string
  exampleId?: string
  scope?: 'fragment' | 'document'
  html?: string
}

type FeedbackOpportunity = 'coverage_list' | 'unknown_component' | 'unknown_example' | 'unsupported_settings'

type ToolUsage = ToolArguments & {
  toolName: string
  isError: boolean
  outcome?: ToolOutcome
  structuredContent?: Record<string, unknown>
}

// H3 uses PostHogMCP directly, so supply instrument()'s intentFallback at capture time.
function intentFallback(toolName: string, component = 'component') {
  switch (toolName) {
    case 'list_components': return 'List supported USWDS components'
    case 'list_examples': return `List USWDS ${component} examples`
    case 'get_example': return `Get USWDS ${component} example HTML`
    case 'get_component_api': return `Review USWDS ${component} requirements`
    case 'styling_guide': return `Look up USWDS ${component} Sass settings`
    case 'validate_component': return `Validate USWDS ${component} HTML`
    default: return `Invoke ${toolName}`
  }
}

export async function capture(config: AnalyticsEnv, event: FeedbackEvent | ToolUsage, metadata: CallMetadata = {}) {
  if (metadata.request && optedOut(metadata.request.req)) {
    if (!('kind' in event)) return
    metadata = {} // Deliver intentional feedback without client or model information.
  }
  const token = config.POSTHOG_PROJECT_TOKEN
  if (!token) {
    if ('kind' in event) console.info(event)
    return
  }
  // Each Worker call owns its queue. Do not add conversation handles to MCP replies.
  const client = new PostHogMCP(token, {
    host: config.POSTHOG_REGION === 'eu' ? 'https://eu.i.posthog.com' : 'https://us.i.posthog.com',
    serverBuild: config.MCP_SERVER_BUILD,
    disableGeoip: true, enableConversationId: false,
    enableExceptionAutocapture: false,
    // The SDK infers duration from timestamps, but Worker clocks freeze during CPU work.
    beforeSend(message) {
      delete message.properties?.$mcp_duration_ms
      return message
    },
    fetchRetryCount: 0, requestTimeout: 2000,
  })
  const feedback = 'kind' in event
  const fields = await clientFields(client, feedback ? 'send_feedback' : event.toolName, metadata)
  if (feedback) {
    const { kind, topic, toolName, component, impact } = event
    client.captureFeedback({ ...fields, report: {
      feedbackType: feedbackTypes[kind],
      summary: [kind, topic, component, impact].filter(value => value !== 'unspecified').join(' / '),
      toolName: toolName === 'unspecified' ? undefined : toolName,
      extras: { kind, topic, component, impact }, raw: {},
    } })
  } else {
    const { toolName, isError, component, exampleId, html, scope, outcome, structuredContent } = event
    const { markupBytes, ...summary } = outcome ?? {}
    const knownComponent = catalog.feedbackComponents.includes(component ?? '') ? component : undefined
    const errorType = outcome && 'failureReason' in outcome ? outcome.failureReason : undefined
    let feedbackOpportunity: FeedbackOpportunity | undefined
    if (structuredContent?.feedbackHint) {
      if (errorType === 'unknown_component' || errorType === 'unknown_example') feedbackOpportunity = errorType
      else if (toolName === 'list_components') feedbackOpportunity = 'coverage_list'
      else if (toolName === 'styling_guide') feedbackOpportunity = 'unsupported_settings'
    }
    const parameters = { component, exampleId, scope, markupBytes, html }
    // structuredContent is the response without the duplicate JSON text block.
    // Only forward the handler's fixed error messages, never a thrown exception.
    client.captureToolCall({
      ...fields, toolName, isError,
      intent: fields.intent ?? intentFallback(toolName, knownComponent),
      intentSource: fields.intentSource ?? 'inferred',
      errorType,
      error: structuredContent?.error,
      parameters: Object.values(parameters).some(value => value !== undefined) ? parameters : undefined,
      response: structuredContent || outcome ? { ...structuredContent, ...summary } : undefined,
      properties: { ...fields.properties, component: knownComponent, feedbackOpportunity },
    })
  }
  await client.shutdown(2500)
}
