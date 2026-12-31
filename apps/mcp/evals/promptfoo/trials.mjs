import { parseFragment, serialize } from 'parse5'
import { lookup } from '../../src/components/index.ts'
import { validateComponent } from '../../src/validate.ts'

const valid = [
  '<div class="usa-accordion">',
  '<h2 class="usa-accordion__heading"><button type="button" class="usa-accordion__button" aria-expanded="true" aria-controls="help">Help</button></h2>',
  '<div class="usa-accordion__content" id="help">Details</div>',
  '</div>',
].join('\n')

export const cases = {
  valid,
  missing: valid.replace(' aria-controls="help"', ''),
  mismatch: valid.replace('aria-controls="help"', 'aria-controls="other"'),
}

export const system = 'Review the supplied USWDS accordion markup. Use the lookup tool if available and useful. Return JSON only with valid (boolean) and replacement (the full corrected button and heading line, or null if valid). Keep all unrelated markup intact.'
export const promptFor = task => 'Check this complete accordion:\n\n' + cases[task]

export async function trial({ complete, prompt, tool, call }) {
  const messages = [{ role: 'system', content: system }, { role: 'user', content: prompt }]
  const calls = []
  let tokens = 0
  const signal = AbortSignal.timeout(90_000)
  const result = (answer, failure) => ({ answer, failure, calls, tokens })
  for (let turn = 0; turn < 4; turn++) {
    const tools = tool && turn < 3 ? [{ type: 'function', function: {
      name: tool.name, description: tool.description, parameters: tool.inputSchema,
    } }] : undefined
    const response = await complete(messages, tools, signal)
    tokens += response.usage?.total_tokens ?? 0
    const choice = response.choices?.[0]
    const message = choice?.message
    if (!message) return result('', 'Model returned no message')
    if (!message.tool_calls?.length) {
      return choice.finish_reason === 'stop'
        ? result(message.content ?? '')
        : result('', 'Model did not finish its answer')
    }
    const [request] = message.tool_calls
    if (!tools || message.tool_calls.length !== 1 || request.function?.name !== tool.name) {
      return result('', 'Model requested an unavailable tool or exceeded the call limit')
    }
    let input
    try {
      input = JSON.parse(request.function.arguments)
    } catch {
      return result('', 'Model returned malformed tool arguments')
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return result('', 'Model tool arguments must be a JSON object')
    }
    const reply = await call(input, signal)
    calls.push({ name: tool.name, input, isError: !!reply.isError })
    messages.push(message, {
      role: 'tool', tool_call_id: request.id,
      content: reply.content.find(item => item.type === 'text')?.text ?? '',
    })
  }
}

export function score(task, { answer, failure }) {
  if (failure) return [failure]
  let review
  try {
    review = JSON.parse(answer)
  } catch {
    return ['Model returned a malformed review']
  }
  if (task === 'valid') {
    return review?.valid === true && review.replacement === null ? [] : ['Expected valid markup with no repair']
  }
  if (review?.valid !== false || typeof review.replacement !== 'string' || /[\r\n]/.test(review.replacement)) {
    return ['Expected an invalid verdict and a one-line repair']
  }
  const lines = cases[task].split('\n')
  lines[1] = review.replacement
  if (!validateComponent(lookup('accordion').spec, lines.join('\n'), 'document').valid) {
    return ['Repair did not pass static validation']
  }
  const repairedLine = serialize(parseFragment(review.replacement))
  const expectedLine = serialize(parseFragment(valid.split('\n')[1]))
  return repairedLine === expectedLine ? [] : ['Repair changed unrelated markup or content']
}
