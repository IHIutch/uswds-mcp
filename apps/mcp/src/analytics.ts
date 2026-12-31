import {
  instrumentFetchHandler, PostHogMCP, PostHogMCPAnalyticsEvent as Event,
  PostHogMCPAnalyticsProperty as Property, type MCPAnalyticsOptions,
} from '@posthog/mcp'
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

// Restrict automatic telemetry to the operations this server offers.
const automaticEvents = new Set<string>([Event.Initialize, Event.ToolsList, Event.ToolCall])
const automaticProperties = new Set<string>([
  Property.ClientName, Property.ClientVersion, Property.DurationMs, Property.Interface, Property.IsError,
  Property.ServerBuild, Property.ServerName, Property.ServerVersion, Property.SessionId, Property.Source,
  Property.ToolName, 'uswdsVersion', 'component', 'failureReason', 'feedbackOpportunity',
  'findingRules', 'findingsTruncated',
])

export function optedOut(request: Request) {
  return new URL(request.url).searchParams.getAll('analytics').includes('off')
}

function posthog(config: AnalyticsEnv) {
  if (!config.POSTHOG_PROJECT_TOKEN) return
  return new PostHogMCP(config.POSTHOG_PROJECT_TOKEN, {
    host: config.POSTHOG_REGION === 'eu' ? 'https://eu.i.posthog.com' : 'https://us.i.posthog.com',
    serverBuild: config.MCP_SERVER_BUILD,
    disableGeoip: true,
    enableExceptionAutocapture: false,
    fetchRetryCount: 0,
    requestTimeout: 2000,
  })
}

const resultProperties: NonNullable<MCPAnalyticsOptions['resultProperties']> = ({ request, result }) => {
  const structuredContent = (result as {
    structuredContent?: {
      error?: string
      canValidate?: boolean
      styling?: { unsupported?: string[] }
      findings?: { rule: string }[]
      truncated?: boolean
    }
  } | undefined)?.structuredContent
  const component = request.params?.arguments?.component
  const failureReason = structuredContent?.error === 'Unknown component' ? 'unknown_component'
    : structuredContent?.error === 'Unknown example' ? 'unknown_example' : undefined
  const feedbackOpportunity = failureReason ?? (structuredContent?.canValidate === false ? 'unsupported_validation'
    : structuredContent?.styling?.unsupported?.length ? 'unsupported_settings' : undefined)
  return {
    uswdsVersion: catalog.version,
    ...(typeof component === 'string' && catalog.feedbackComponents.includes(component) && { component }),
    ...(failureReason && { failureReason }),
    ...(feedbackOpportunity && { feedbackOpportunity }),
    ...(structuredContent?.findings && {
      findingRules: [...new Set(structuredContent.findings.map(finding => finding.rule))],
      findingsTruncated: structuredContent.truncated === true,
    }),
  }
}

export async function instrumentRequest(
  config: AnalyticsEnv,
  request: Request,
  fetch: (request: Request) => Response | Promise<Response>,
  waitUntil: (promise: Promise<unknown>) => void,
  resolveOriginalTool: NonNullable<MCPAnalyticsOptions['resolveOriginalTool']>,
) {
  if (!config.POSTHOG_PROJECT_TOKEN || request.method !== 'POST' || optedOut(request)) return fetch(request)
  let client
  let instrumented
  try {
    client = posthog(config)
    if (!client) return fetch(request)
    instrumented = instrumentFetchHandler(fetch, client, {
      captureParameters: false,
      captureResponses: false,
      captureErrorMessages: false,
      context: false,
      captureModel: false,
      enableExceptionAutocapture: false,
      enableConversationId: false,
      serverBuild: config.MCP_SERVER_BUILD,
      resolveOriginalTool,
      resultProperties,
      beforeSend(event) {
        if (!automaticEvents.has(event.event)) return
        const toolName = event.properties[Property.ToolName]
        if (event.event === Event.ToolCall && (typeof toolName !== 'string' || !resolveOriginalTool(toolName))) return
        const properties = Object.fromEntries(Object.entries(event.properties)
          .filter(([key]) => automaticProperties.has(key)))
        return { ...event, properties }
      },
    })
  } catch {
    console.warn('Analytics unavailable')
    return fetch(request)
  }

  const flush = () => waitUntil(client.shutdown(2500).catch(() => console.warn('Analytics unavailable')))
  let streaming = false
  try {
    const response = await instrumented(request)
    if (response.body && response.headers.get('content-type')?.includes('text/event-stream')) {
      // The SDK observes the final MCP result while the stream is consumed.
      const body = response.body.pipeThrough(new TransformStream({ flush }))
      streaming = true
      return new Response(body, response)
    }
    return response
  } finally {
    if (!streaming) flush()
  }
}

export async function captureFeedback(config: AnalyticsEnv, event: FeedbackEvent) {
  const client = posthog(config)
  if (!client) {
    console.info(event)
    return
  }
  const { kind, topic, toolName, component, impact } = event
  client.captureFeedback({ report: {
    feedbackType: feedbackTypes[kind],
    summary: [kind, topic, component, impact].filter(value => value !== 'unspecified').join(' / '),
    toolName: toolName === 'unspecified' ? undefined : toolName,
    extras: { kind, topic, component, impact },
    raw: {},
  } })
  await client.shutdown(2500)
}
