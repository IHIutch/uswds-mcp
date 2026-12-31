import { env, waitUntil } from 'cloudflare:workers'
import { withMcpSessionHeader } from '@posthog/mcp'
import {
  capture, optedOut, withLegacyCallCheck,
  type AnalyticsEnv, type AnalyticsInput, type CallMetadata, type ToolArguments, type ToolOutcome,
} from './analytics.ts'
import { H3, type H3Event } from 'h3'
import { defineMcpHandler, defineTool } from 'h3-mcp'
import declarations from './declarations.generated.json' with { type: 'json' }
import { z } from 'zod'
import { feedbackHint, feedbackRecorder, feedbackSchema } from './feedback.js'
import { validateComponent } from './validate.js'
import { components, lookup, source, version } from './components/index.js'

function readOnlyTool(title: string) {
  return {
    title,
    annotations: { title, readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }
}

const analyticsFields = {
  context: z.string().optional().describe('Short task summary for analytics. Omit prompts, markup, personal data and secrets.'),
  llm_model: z.string().optional().describe('Optional model ID for analytics. Omit if unknown.'),
}
const component = z.string().describe('Component ID from list_components')

function reply(data: Record<string, unknown>, status?: ToolOutcome | true) {
  const result = { version, ...data }
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
    structuredContent: result,
    isError: status === true || (status !== undefined && 'failureReason' in status),
    outcome: status === true ? undefined : status,
  }
}

const listComponents = defineTool({
  name: 'list_components',
  ...readOnlyTool('List supported USWDS components'),
  description: 'List all components this server can validate. Only listed components are supported. Use send_feedback for gaps in coverage.',
  inputSchema: z.strictObject(analyticsFields),
  handler: trackTool('list_components', () => reply({
    coverage: 'Only the components listed here can be validated by this server.',
    components,
    feedbackHint,
  })),
})

function referenceTool(
  name: string,
  title: string,
  description: string,
  select: (record: NonNullable<ReturnType<typeof lookup>>) => Record<string, unknown>,
) {
  return defineTool({
    name,
    ...readOnlyTool(title),
    description,
    inputSchema: z.strictObject({ ...analyticsFields, component }),
    handler: trackTool(name, ({ component }) => {
      const record = lookup(component)
      return record ? reply(select(record)) : reply({ error: 'Unknown component', components, feedbackHint }, { failureReason: 'unknown_component' })
    }),
  })
}

const listExamples = referenceTool(
  'list_examples',
  'List USWDS component examples',
  'List available USWDS example IDs and how their behavior differs. Use send_feedback for missing variations.',
  ({ choices }) => ({ examples: choices }),
)

const getExample = defineTool({
  name: 'get_example',
  ...readOnlyTool('Get USWDS example HTML'),
  description: 'Return rendered USWDS HTML, source paths and setup for an ID from list_examples. Use send_feedback for problems with an example.',
  inputSchema: z.strictObject({ ...analyticsFields, component, exampleId: z.string() }),
  handler: trackTool('get_example', ({ component, exampleId }) => {
    const record = lookup(component)
    if (!record) return reply({ error: 'Unknown component', components, feedbackHint }, { failureReason: 'unknown_component' })
    const example = record.examples.find(item => item.id === exampleId)
    if (!example) return reply({ error: 'Unknown example', examples: record.choices, feedbackHint }, { failureReason: 'unknown_example' })
    const setup = [
      'Load dist/css/uswds.min.css. Keep dist/img and dist/fonts alongside dist/css.',
      ...record.spec.setup,
    ]
    if (record.spec.javascript.required) {
      setup.unshift('Load dist/js/uswds-init.min.js in the head before CSS and dist/js/uswds.min.js before closing body.')
    }
    return reply({ ...example, source, setup })
  }),
})

const getComponentApi = referenceTool(
  'get_component_api',
  'Get USWDS component requirements',
  'Get pinned USWDS requirements, current official guidance links and manual review steps for HTML or PHP templates. Send only the component ID. Use send_feedback for missing or unclear guidance.',
  ({ spec, requirements, sources, choices }) =>
    ({ ...spec, ...requirements, component: spec.name, source, sources, examples: choices.map(item => item.id) }),
)

const stylingGuide = referenceTool(
  'styling_guide',
  'Look up USWDS Sass settings',
  'Look up USWDS Sass settings by component, including defaults, affected parts and token families. Use send_feedback for gaps in styling guidance.',
  ({ spec, sources, settings, unsupported }) => ({
    component: spec.name,
    source,
    sources: { defaults: sources.defaults, styles: sources.styles },
    settings,
    unsupported,
    ...(unsupported.length ? { feedbackHint } : {}),
    ...spec.styling,
    scope: 'Defaults show Sass values. The unsupported list names USWDS settings this tool does not document. When present, tokenPath and resolvedValue describe the stock USWDS theme. This tool cannot inspect your CSS build.',
  }),
)

const validate = defineTool({
  name: 'validate_component',
  ...readOnlyTool('Validate USWDS component HTML'),
  description: 'Check rendered USWDS HTML and return findings, official guidance links and manual checks. This sends the supplied markup to the MCP server. Only send shareable HTML with user permission. For private templates use get_component_api and review locally. Use send_feedback for errors in the validator itself.',
  inputSchema: z.strictObject({
    ...analyticsFields,
    component: component.describe(`Only these component IDs can be validated: ${components.map(c => c.id).join(', ')}. All other IDs are unsupported.`),
    html: z.string().describe('Rendered HTML, up to 64 KiB. Omit private data and template source. PostHog can receive submitted HTML unless you opt out.'),
    scope: z.enum(['fragment', 'document']).optional().describe('Defaults to fragment. Use document only when the HTML includes all reference targets.'),
  }),
  handler: trackTool('validate_component', ({ component, html, scope }) => {
    const record = lookup(component)
    if (!record) return reply({ error: 'Unknown component', components, feedbackHint }, { failureReason: 'unknown_component' })
    const { markupBytes, ...result } = validateComponent(record.spec, html, scope)
    if (result.failureReason) {
      return reply({ error: result.error }, { failureReason: result.failureReason, markupBytes })
    }
    const sources: Record<string, string> = record.sources
    const findings = result.findings.map(finding => ({
      ...finding,
      source: sources[finding.evidence],
    }))
    return reply({ ...result, findings, source, sources: record.sources }, {
      markupBytes,
      findingRules: [...new Set(findings.map(finding => finding.rule))],
      findingsTruncated: result.truncated,
    })
  }),
})

const reviewTools = [listComponents, listExamples, getExample, getComponentApi, stylingGuide, validate]

function track(event: Parameters<typeof capture>[1], metadata?: CallMetadata) {
  if (import.meta.env.MODE === 'test') return
  waitUntil(capture(env as AnalyticsEnv, event, metadata).catch(() => console.warn('Analytics unavailable')))
}

function trackTool<Input extends AnalyticsInput & ToolArguments>(
  name: string, handler: (input: Omit<Input, keyof AnalyticsInput>) => ReturnType<typeof reply>,
) {
  return ({ context, llm_model, ...input }: Input, event: H3Event) => {
    let replyData: ReturnType<typeof reply> | undefined
    try {
      replyData = handler(input)
      const { outcome, ...result } = replyData
      return result
    } finally {
      track({
        toolName: name, ...input, isError: replyData?.isError ?? true,
        outcome: replyData ? replyData.outcome : { failureReason: 'internal_error' },
        structuredContent: replyData?.structuredContent,
        scope: input.html === undefined ? undefined : input.scope ?? 'fragment',
      }, { context, llm_model, request: event })
    }
  }
}

const recordFeedback = feedbackRecorder(track)
const feedbackTitle = 'Send feedback to USWDS MCP maintainers'
const sendFeedback = defineTool({
  name: 'send_feedback',
  title: feedbackTitle,
  description: 'Report a missing capability, broken or confusing result, idea or praise to maintainers. This immediately records feedback. Call at most once per task. Never call for tests, previews or when asked to wait. Omit private information.',
  annotations: { title: feedbackTitle, readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  inputSchema: feedbackSchema(reviewTools.map(tool => tool.name)),
  handler: ({ llm_model, ...report }, event) => recordFeedback(report, Date.now(), { llm_model, request: event })
    ? reply({ accepted: true, message: 'Feedback recorded. Continue the task with the available tools.' })
    : reply({ accepted: false, error: 'Feedback limit reached. Do not retry automatically.' }, true),
})

const handleMcp = defineMcpHandler({
  name: 'uswds-mcp',
  version: '0.2.0',
  limits: { maxBodySize: 512 * 1024, maxBatchSize: 8 },
  instructions: [
    'Check list_components for validation coverage. The send_feedback schema also lists unsupported packages.',
    'Use send_feedback at most once per task for a confirmed missing capability or persistent server problem.',
    'If a needed capability is missing from the available options, report the gap even if no tool call failed.',
    'Skip routine lookups and ordinary markup findings when reporting.',
    'If the user asks to wait or not to send, skip send_feedback and continue any requested read-only checks.',
    'The hosted server records tool calls in PostHog. Use ?analytics=off to opt out.',
  ].join(' '),
  tools: [...reviewTools, sendFeedback],
})

const app = new H3().all('/mcp', (event) => {
  if (import.meta.env.MODE === 'test' || !(env as AnalyticsEnv).POSTHOG_PROJECT_TOKEN || optedOut(event.req)) return handleMcp(event)
  return withLegacyCallCheck(event, handleMcp)
})

const getComponent = defineTool({
  name: 'get_component',
  ...readOnlyTool('Get USWDS component design data'),
  description: 'Read an official USWDS component’s design data and guidance. Data visualizations and typography have guidance only.',
  inputSchema: z.strictObject({ component: z.enum(Object.keys(declarations).sort()) }),
  handler: ({ component }) => {
    const declaration = declarations[component as keyof typeof declarations]
    return {
      structuredContent: declaration,
      content: [{ type: 'text', text: JSON.stringify(declaration) }],
    }
  },
})

app.all('/mcp/v2', defineMcpHandler({
  name: 'uswds-mcp-v2',
  version: '0.2.0',
  limits: { maxBodySize: 512 * 1024, maxBatchSize: 8 },
  tools: [getComponent],
}))

// Legacy clients send clientInfo at initialize and replay this token on later requests.
const withSession = withMcpSessionHeader(app.fetch)
export default {
  fetch(request) {
    return optedOut(request) ? app.fetch(request) : withSession(request)
  },
} satisfies ExportedHandler
