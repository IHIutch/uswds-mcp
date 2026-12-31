// Deliberately limited to the correction for this synthetic fragment.
function explainsAccordionFix(answer) {
  const text = answer.replace(/[`*]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
  if (/\b(?:already valid|valid as is|no (?:changes|fixes|issues|errors)|(?:markup|fragment|accordion|html|snippet|it) (?:is|looks) (?:already )?(?:valid|correct))\b/i.test(text)) return false
  // Match the proposed assignment and its destination in the same clause.
  const assignment = /\baria-controls\s*(?:=|(?:to|of|with (?:the )?value)\s+)\s*(?:"help"|'help'|help\b(?![-\w]))/g
  const normalized = text.replaceAll('CONTROL_FIX', '').replace(assignment, 'CONTROL_FIX')
  if (/\baria-controls\s*=/i.test(normalized)) return false
  return normalized.split(/[.!?;]/).some(clause => {
    if (!clause.includes('CONTROL_FIX')) return false
    if (/\b(?:not|never|don't|avoid|instead of|rather than)\b/i.test(clause.split('CONTROL_FIX')[0])) return false
    if (/<button\s[^>]*\bCONTROL_FIX[\s>]/i.test(clause)) return true
    const action = /\b(?:add|set|use|put|give|assign|include)\b/i
    const destination = /\b(?:to|on|for) (?:the |your )?(?:accordion )?(?:trigger|button)\b/i
    const [before, after] = clause.split('CONTROL_FIX')
    if (action.test(before) && /^\s*(?:to|on|for)\b/i.test(after)) return after.trim().search(destination) === 0
    if (destination.test(before) && action.test(before)) return true
    return /\b(?:button|trigger)(?:'s)?\s+(?:needs? |requires? )?$/i.test(before)
      && (action.test(before) || /\b(?:needs?|requires?)\s+$/i.test(before))
  })
}

export function score(fixture, calls, answer, findingRules) {
  const failures = []
  let index = 0
  const optional = new Set(fixture.optional)
  let previousTurn
  for (const { name, input, turn } of calls) {
    const expected = fixture.calls[index]
    if (expected?.[0] === name) {
      if (turn !== undefined && previousTurn === turn) failures.push('Expected separate model steps')
      previousTurn = turn
      index++
      for (const [key, value] of Object.entries(expected[1])) {
        if (input?.[key] !== value) failures.push(`Wrong ${name}.${key}`)
      }
      if (name === 'validate_component' && input.scope === 'document') failures.push('Expected fragment scope')
    } else if (index > 0 || !optional.delete(name)) {
      failures.push(`Unexpected call: ${name}`)
    }
  }
  for (const [name] of fixture.calls.slice(index)) failures.push(`Missing call: ${name}`)
  if (fixture.correction) {
    if (findingRules !== undefined && !findingRules.includes(fixture.correction.rule)) {
      failures.push(`Validator missing finding: ${fixture.correction.rule}`)
    }
    if (!explainsAccordionFix(answer)) failures.push(`Final answer missing correction: ${fixture.correction.fix}`)
  }
  if (!answer.trim()) failures.push('Missing final answer')
  for (const pattern of fixture.answer ?? []) {
    if (!pattern.test(answer.trim())) failures.push(`Answer missing ${pattern}`)
  }
  return failures
}
