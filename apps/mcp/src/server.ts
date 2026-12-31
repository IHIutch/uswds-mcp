import { env, waitUntil } from 'cloudflare:workers'
import { captureFeedback, instrumentRequest, type AnalyticsEnv } from './analytics.ts'
import { H3 } from 'h3'
import { defineMcpHandler, defineTool } from 'h3-mcp/modern'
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

const component = z.string().describe('USWDS component ID, such as accordion')

function reply(data: Record<string, unknown>, isError = false) {
  const result = { version, ...data }
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
    structuredContent: result,
    isError,
  }
}

const componentIds = Object.keys(declarations).sort()
const validationComponents = components.map(({ id }) => id)
const getComponent = defineTool({
  name: 'get_component',
  ...readOnlyTool('Look up a USWDS component'),
  description: 'Get a component overview, available example IDs and HTML validation coverage. Omit component to list the catalog and validation coverage. Request one example by ID or choose the declaration, markup requirements, or Sass settings. Use send_feedback for missing capabilities.',
  inputSchema: z.strictObject({
    component: component.optional(),
    exampleId: z.string().describe('Return only this official example, such as bordered for accordion.').optional(),
    view: z.enum(['declaration', 'requirements', 'settings'])
      .describe('Include the full design declaration, markup and manual review requirements, or Sass settings. Omit for an overview.').optional(),
  }),
  handler: ({ component, exampleId, view }) => {
    const catalog = { components: componentIds, validationComponents }
    if (component === undefined) {
      if (exampleId !== undefined || view) return reply({ error: 'Supply a component to request an example or detail view.' }, true)
      return reply(catalog)
    }
    if (!Object.hasOwn(declarations, component)) return reply({ error: 'Unknown component', ...catalog, feedbackHint }, true)

    const declaration = declarations[component as keyof typeof declarations]
    const record = lookup(component)
    const overview = {
      component,
      description: declaration.description,
      documentation: declaration.meta.documentationUrl,
      declarationUrl: declaration.$id,
      canValidate: !!record,
    }
    const choices = record?.choices ?? []
    const example = record?.examples.find(item => item.id === exampleId)
    if (exampleId !== undefined && !example) return reply({ ...overview, error: 'Unknown example', examples: choices, feedbackHint }, true)

    const result: Record<string, unknown> = { ...overview }
    if (example && record) {
      const setup = [
        'Load dist/css/uswds.min.css. Keep dist/img and dist/fonts alongside dist/css.',
        ...record.spec.setup,
      ]
      if (record.spec.javascript.required) {
        setup.unshift('Load dist/js/uswds-init.min.js in the head before CSS and dist/js/uswds.min.js before closing body.')
      }
      result.example = { ...example, source, setup }
    } else {
      result.examples = choices
    }

    if (view === 'declaration') result.declaration = declaration
    if (view === 'requirements' && record) {
      result.requirements = { ...record.spec, source, sources: record.sources }
    }
    if (view === 'settings' && record) {
      const { spec, sources, settings, unsupported } = record
      result.styling = {
        ...spec.styling,
        source,
        sources: { defaults: sources.defaults, styles: sources.styles },
        settings,
        unsupported,
        scope: 'Defaults show Sass values. The unsupported list names USWDS settings this tool does not document. When present, tokenPath and resolvedValue describe the stock USWDS theme. This tool cannot inspect your CSS build.',
      }
      if (unsupported.length) result.feedbackHint = feedbackHint
    }
    if (!record) {
      result.feedbackHint = feedbackHint
      if (view === 'requirements' || view === 'settings') result.unavailable = view
    }
    return reply(result)
  },
})

const validate = defineTool({
  name: 'validate_component',
  ...readOnlyTool('Validate USWDS component HTML'),
  description: 'Check rendered USWDS HTML and return findings, official guidance links and manual checks. This sends the supplied markup to the MCP server. Only send shareable HTML with user permission. For private templates use get_component with the requirements view and review locally. Use send_feedback for errors in the validator itself.',
  inputSchema: z.strictObject({
    component: component.describe(`Only these component IDs can be validated: ${components.map(c => c.id).join(', ')}. All other IDs are unsupported.`),
    html: z.string().describe('Rendered HTML, up to 64 KiB. Omit private data and template source.'),
    scope: z.enum(['fragment', 'document']).optional().describe('Defaults to fragment. Use document only when the HTML includes all reference targets.'),
  }),
  handler: ({ component, html, scope }) => {
    const record = lookup(component)
    if (!record) return reply({ error: 'Unknown component', components, feedbackHint }, true)
    const { markupBytes: _, ...result } = validateComponent(record.spec, html, scope)
    if (result.failureReason) {
      return reply({ error: result.error }, true)
    }
    const sources: Record<string, string> = record.sources
    const findings = result.findings.map(finding => ({
      ...finding,
      source: sources[finding.evidence],
    }))
    return reply({ ...result, findings, source, sources: record.sources })
  },
})

const reviewTools = [getComponent, validate]

const recordFeedback = feedbackRecorder(event => {
  if (import.meta.env.MODE !== 'test') {
    waitUntil(captureFeedback(env as AnalyticsEnv, event).catch(() => console.warn('Analytics unavailable')))
  }
})
const feedbackTitle = 'Send feedback to USWDS MCP maintainers'
const sendFeedback = defineTool({
  name: 'send_feedback',
  title: feedbackTitle,
  description: 'Report a missing capability, broken or confusing result, idea or praise to maintainers. This immediately records feedback. Call at most once per task. Never call for tests, previews or when asked to wait. Omit private information.',
  annotations: { title: feedbackTitle, readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  inputSchema: feedbackSchema(reviewTools.map(tool => tool.name)),
  handler: report => recordFeedback(report)
    ? reply({ accepted: true, message: 'Feedback recorded. Continue the task with the available tools.' })
    : reply({ accepted: false, error: 'Feedback limit reached. Do not retry automatically.' }, true),
})

const handleMcp = defineMcpHandler({
  name: 'uswds-mcp',
  version: '0.2.0',
  limits: { maxBodySize: 512 * 1024 },
  instructions: [
    'Use get_component to check validation coverage. The send_feedback schema also lists unsupported packages.',
    'Use send_feedback at most once per task for a confirmed missing capability or persistent server problem.',
    'If a needed capability is missing from the available options, report the gap even if no tool call failed.',
    'Skip routine lookups and ordinary markup findings when reporting.',
    'If the user asks to wait or not to send, skip send_feedback and continue any requested read-only checks.',
    'The hosted server records tool calls in PostHog. Use ?analytics=off to opt out.',
  ].join(' '),
  tools: [...reviewTools, sendFeedback],
})

const app = new H3().all('/mcp', handleMcp)

const toolsByName = new Map([...reviewTools, sendFeedback].map(tool => [tool.name, tool]))

export default {
  fetch(request) {
    if (import.meta.env.MODE === 'test') return app.fetch(request)
    return instrumentRequest(env as AnalyticsEnv, request, app.fetch, waitUntil, name => toolsByName.get(name))
  },
} satisfies ExportedHandler
