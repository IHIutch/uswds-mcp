import type { CallMetadata } from './analytics.ts'
import { z } from 'zod'
import catalog from './catalog.json' with { type: 'json' }

export const feedbackHint = 'If a capability is still missing after checking the available options, report it once with send_feedback unless the user asks you to wait or skip reporting.'

export function feedbackSchema(toolNames: string[]) {
  return z.strictObject({
    llm_model: z.string().optional().describe('Optional model ID for analytics. Omit if unknown.'),
    kind: z.enum(['missing', 'broken', 'confusing', 'idea', 'praise'])
      .describe('Use broken for incorrect results, including false positives and false negatives.'),
    topic: z.enum(['component', 'example', 'setup', 'guidance', 'styling', 'validation',
      'false_positive', 'false_negative', 'tool_input', 'tool_output', 'other'])
      .describe('Use false_positive for valid markup incorrectly flagged, false_negative for missed errors.'),
    component: z.enum(catalog.feedbackComponents).optional()
      .describe('USWDS component or package ID, including packages outside current coverage. Omit if unlisted.'),
    toolName: z.enum(toolNames).optional().describe('Omit when no existing tool applies.'),
    impact: z.enum(['blocked', 'worked_around', 'friction']).optional().describe('Omit for praise.'),
  })
}

type Feedback = z.infer<ReturnType<typeof feedbackSchema>>
export type FeedbackEvent = Pick<Feedback, 'kind' | 'topic'> & {
  event: 'uswds_feedback'
  uswdsVersion: string
  component: string
  toolName: string
  impact: NonNullable<Feedback['impact']> | 'unspecified'
}

// Best-effort loop guard per Worker isolate. No user or session identifiers.
export function feedbackRecorder(write: (event: FeedbackEvent, metadata?: CallMetadata) => void) {
  let resetAt = 0
  let count = 0
  return ({ kind, topic, component, toolName, impact }: Feedback, now = Date.now(), metadata?: CallMetadata) => {
    if (now >= resetAt) {
      resetAt = now + 60_000
      count = 0
    }
    if (count >= 60) return false
    count++
    // Keep reports without an affected tool or component in grouped counts.
    write({
      event: 'uswds_feedback', uswdsVersion: catalog.version, kind, topic,
      component: component ?? 'unspecified',
      toolName: toolName ?? 'unspecified',
      impact: impact ?? 'unspecified',
    }, metadata)
    return true
  }
}
