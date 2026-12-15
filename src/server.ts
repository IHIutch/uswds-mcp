import { env, waitUntil } from 'cloudflare:workers'
import { capture, type AnalyticsEnv } from './analytics.ts'
import { H3 } from 'h3'
import { defineMcpHandler, defineTool } from 'h3-mcp'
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
  description: 'List all components this server can validate. A component absent from this list is unsupported, even if send_feedback accepts its ID.',
  handler: trackTool('list_components', () => reply({
    coverage: 'Only the components listed here can be validated by this server.',
    components,
  })),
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
    component: component.describe(`Only these component IDs can be validated: ${components.map(c => c.id).join(', ')}. All other IDs are unsupported.`),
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
  description: 'Report a missing capability, broken or confusing result, idea or praise to maintainers. This immediately records feedback. Call at most once per task. Never call for tests, previews or when asked to wait. Omit private information.',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  inputSchema: feedbackSchema(reviewTools.map(tool => tool.name)),
  handler: report => recordFeedback(report)
    ? reply({ accepted: true, message: 'Feedback recorded. Continue the task with the available tools.' })
    : reply({ accepted: false, error: 'Feedback limit reached. Do not retry automatically.' }, true),
})

const app = new H3().all('/mcp', defineMcpHandler({
  name: 'uswds-mcp',
  version: '0.2.0',
  limits: { maxBodySize: 512 * 1024, maxBatchSize: 8 },
  instructions: 'Check list_components for validation coverage. The broader send_feedback component list includes unsupported packages for reporting gaps. Use send_feedback once per task for missing capabilities or persistent server problems. Ordinary markup findings are not server failures. If the user asks to wait or not to send, skip send_feedback and continue any requested read-only checks.',
  tools: [...reviewTools, sendFeedback],
}))

export default { fetch: app.fetch } satisfies ExportedHandler
