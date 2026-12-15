import { env, waitUntil } from 'cloudflare:workers'
import { capture, type AnalyticsEnv } from './analytics.ts'
import { H3 } from 'h3'
import { canRequestInput, defineMcpHandler, defineTool, getElicitedContent, inputRequired, mcpElicit } from 'h3-mcp'
import { z } from 'zod'
import { feedbackHint, feedbackRecorder, feedbackSchema } from './feedback.js'
import { validateComponent } from './validate.js'
import { components, lookup, source, version } from './components/index.js'

const annotations = { readOnlyHint: true, openWorldHint: false }
const component = z.string().describe('Component ID from list_components')

function reply(data: Record<string, unknown>, isError = false) {
  const result = { version, ...data }
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
    structuredContent: result,
    isError,
  }
}

const listComponents = defineTool({
  name: 'list_components',
  annotations,
  description: 'List components covered by this USWDS snapshot.',
  handler: trackTool('list_components', () => reply({ components })),
})

function referenceTool(
  name: string,
  description: string,
  select: (record: NonNullable<ReturnType<typeof lookup>>) => Record<string, unknown>,
) {
  return defineTool({
    name,
    annotations,
    description,
    inputSchema: z.strictObject({ component }),
    handler: trackTool(name, ({ component }) => {
      const record = lookup(component)
      return record ? reply(select(record)) : reply({ error: 'Unknown component', components, feedbackHint }, true)
    }),
  })
}

const listExamples = referenceTool(
  'list_examples',
  'List available USWDS example IDs and how their behavior differs.',
  ({ choices }) => ({ examples: choices }),
)

const getExample = defineTool({
  name: 'get_example',
  annotations,
  description: 'Return rendered USWDS HTML, source paths and setup for an ID from list_examples.',
  inputSchema: z.strictObject({ component, exampleId: z.string() }),
  handler: trackTool('get_example', ({ component, exampleId }) => {
    const record = lookup(component)
    if (!record) return reply({ error: 'Unknown component', components, feedbackHint }, true)
    const example = record.examples.find(item => item.id === exampleId)
    if (!example) return reply({ error: 'Unknown example', examples: record.choices, feedbackHint }, true)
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
  'Get pinned USWDS requirements, current official guidance links and manual review steps for HTML or PHP templates. Send only the component ID.',
  ({ spec, sources, choices }) => ({ ...spec, component: spec.name, source, sources, examples: choices.map(item => item.id) }),
)

const stylingGuide = referenceTool(
  'styling_guide',
  'Look up USWDS Sass settings by component, including defaults, affected parts and token families.',
  ({ spec, sources, settings, unsupported }) => ({
    component: spec.name,
    source,
    sources: { defaults: sources.defaults, styles: sources.styles },
    settings,
    unsupported,
    ...spec.styling,
    scope: 'Defaults are Sass values. Unsupported settings exist upstream but have no guidance here. Token families are examples, not validation of a custom build.',
  }),
)

const validate = defineTool({
  name: 'validate_component',
  description: 'Check rendered USWDS HTML and return findings, official guidance links and manual checks. This sends the supplied markup to the MCP server. Only send shareable HTML with user permission. For private templates use get_component_api and review locally.',
  annotations,
  inputSchema: z.strictObject({
    component,
    html: z.string().describe('Rendered HTML, up to 64 KiB. Omit private data and template source.'),
    scope: z.enum(['fragment', 'document']).optional().describe('Default fragment. Use document only when all reference targets are included.'),
  }),
  handler: trackTool('validate_component', ({ component, html, scope }) => {
    const record = lookup(component)
    if (!record) return reply({ error: 'Unknown component', components, feedbackHint }, true)
    const result = validateComponent(record.spec, html, scope)
    if ('error' in result) return reply(result, true)
    const sources: Record<string, string> = record.sources
    const findings = result.findings.map(finding => ({
      ...finding,
      source: sources[finding.evidence],
    }))
    return reply({ ...result, findings, source, sources: record.sources })
  }),
})

const reviewTools = [listComponents, listExamples, getExample, getComponentApi, stylingGuide, validate]

function track(event: Parameters<typeof capture>[1]) {
  if (import.meta.env.MODE === 'test') return
  waitUntil(capture(env as AnalyticsEnv, event).catch(() => console.warn('Analytics unavailable')))
}

function trackTool<Args extends unknown[], Result extends { isError?: boolean }>(
  name: string, handler: (...args: Args) => Result,
) {
  return (...args: Args) => {
    let isError = true
    try {
      const result = handler(...args)
      isError = !!result.isError
      return result
    } finally {
      const input = args[0]
      const component = input && typeof input === 'object' && 'component' in input && typeof input.component === 'string'
        ? input.component : undefined
      track({ toolName: name, component, isError })
    }
  }
}

const recordFeedback = feedbackRecorder(track)
const sendFeedback = defineTool({
  name: 'send_feedback',
  description: 'Only after the user approves an exact draft in a later message, open the final confirmation form. Never call for a draft or a request to wait. Draft in plain chat using only the fields below. Use kind "broken" and topic "false_positive" for a false alarm. Never retry automatically. No private data or test reports.',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  inputSchema: feedbackSchema(reviewTools.map(tool => tool.name)),
  handler: (report, event) => {
    const confirm = mcpElicit({
      message: `Share this feedback with the USWDS MCP maintainers?\n${JSON.stringify(report, null, 2)}`,
      requestedSchema: {
        type: 'object',
        properties: { share: { type: 'boolean', title: 'Send this exact report', default: false } },
        required: ['share'],
      },
    })
    if (!canRequestInput(event, confirm)) {
      return reply({ accepted: false, error: 'Client confirmation form unavailable. Nothing sent. Do not retry.' }, true)
    }
    // Match the form response to the exact validated fields across stateless MCP rounds.
    const key = ['feedback', report.kind, report.topic, report.component, report.toolName, report.impact].join('.')
    if (!event.context.mcp?.inputResponses) {
      return inputRequired(event, { inputRequests: { [key]: confirm } })
    }
    if (getElicitedContent(event, key)?.share !== true) {
      return reply({ accepted: false, reason: 'No confirmation. Nothing sent. Do not retry.' })
    }
    return recordFeedback(report)
      ? reply({ accepted: true })
      : reply({ accepted: false, error: 'Feedback limit reached. Do not retry automatically.' }, true)
  },
})

const app = new H3().all('/mcp', defineMcpHandler({
  name: 'uswds-mcp',
  version: '0.2.0',
  limits: { maxBodySize: 512 * 1024, maxBatchSize: 8 },
  instructions: [
    'For a missing capability or repeated server error, offer feedback once. Ordinary markup findings are not server errors.',
    'Drafting feedback is a chat-only task. When a user asks to see a report or wait for approval, call NO tools.',
    'In one reply, show a JSON object matching the send_feedback input schema, followed by the question "Do you approve sending this report?" Then stop.',
    'Only call send_feedback after a later user message approves that exact draft. The client asks the user for final confirmation.',
  ].join(' '),
  tools: [...reviewTools, sendFeedback],
}))

export default { fetch: app.fetch } satisfies ExportedHandler
