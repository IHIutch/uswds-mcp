import { PostHogMCP, type PostHogMCPOptions } from '@posthog/mcp'
import type { FeedbackEvent } from './feedback.ts'
import catalog from './catalog.json' with { type: 'json' }

export interface AnalyticsEnv {
  POSTHOG_PROJECT_TOKEN?: string
  POSTHOG_REGION?: string
}

const feedbackTypes = {
  missing: 'missing_capability',
  broken: 'issue',
  confusing: 'issue',
  idea: 'other',
  praise: 'praise',
} as const

// Each Worker call owns its queue. Never share request state or client identity.
export async function capture(config: AnalyticsEnv, event: FeedbackEvent | {
  toolName: string, component?: string, isError: boolean
}) {
  const token = config.POSTHOG_PROJECT_TOKEN
  if (!token) {
    if ('kind' in event) console.info(event)
    return
  }
  const options: PostHogMCPOptions = {
    host: config.POSTHOG_REGION === 'eu' ? 'https://eu.i.posthog.com' : 'https://us.i.posthog.com',
    disableGeoip: true, captureModel: false, enableConversationId: false,
    enableExceptionAutocapture: false, captureErrorMessages: false,
    // The SDK infers duration from timestamps, but Worker clocks freeze during CPU work.
    beforeSend(message) {
      delete message.properties?.$mcp_duration_ms
      return message
    },
    fetchRetryCount: 0, requestTimeout: 2000,
  }
  const client = new PostHogMCP(token, options)
  const properties = { uswdsVersion: catalog.version }
  if ('kind' in event) {
    const { kind, topic, toolName, component, impact } = event
    client.captureFeedback({ properties, report: {
      feedbackType: feedbackTypes[kind],
      summary: [kind, topic, component, impact].filter(value => value !== 'unspecified').join(' / '),
      toolName: toolName === 'unspecified' ? undefined : toolName,
      extras: { kind, topic, component, impact }, raw: {},
    } })
  } else {
    const { toolName, isError, component } = event
    client.captureToolCall({ toolName, isError, properties: {
      ...properties, component: component && catalog.feedbackComponents.includes(component) ? component : undefined,
    } })
  }
  await client.shutdown(2500)
}
