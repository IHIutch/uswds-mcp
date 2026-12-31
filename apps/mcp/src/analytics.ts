import { instrumentFetchHandler, PostHogMCP, type MCPAnalyticsOptions } from '@posthog/mcp'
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

const resultProperties: NonNullable<MCPAnalyticsOptions['resultProperties']> = ({ toolName, request, result }) => {
  const structuredContent = (result as {
    structuredContent?: { error?: string, feedbackHint?: string, findings?: { rule: string }[], truncated?: boolean }
  } | undefined)?.structuredContent
  const component = request.params?.arguments?.component
  const failureReason = structuredContent?.error === 'Unknown component' ? 'unknown_component'
    : structuredContent?.error === 'Unknown example' ? 'unknown_example' : undefined
  const feedbackOpportunity = !structuredContent?.feedbackHint ? undefined
    : failureReason ?? (toolName === 'list_components' ? 'coverage_list'
      : toolName === 'styling_guide' ? 'unsupported_settings' : undefined)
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
