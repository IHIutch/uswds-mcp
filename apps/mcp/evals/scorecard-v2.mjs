function count(rows, predicate) {
  return { count: rows.filter(predicate).length, total: rows.length }
}

function median(values) {
  if (!values.length) return null
  values.sort((a, b) => a - b)
  const mid = Math.floor(values.length / 2)
  return (values[mid] + values[Math.floor((values.length - 1) / 2)]) / 2
}

function card(rows) {
  const passed = count(rows, r => r.decision === 'pass')
  const available = rows.filter(r => r.condition === 'B')
  const calls = available.flatMap(r => r.attempt.calls ?? [])
  const known = rows.filter(r => r.accessibility != null)
  function resource(read) {
    const values = rows.map(r => read(r.attempt))
    const missing = values.filter(v => !Number.isFinite(v)).length
    const total = missing || !rows.length ? null : values.reduce((a, b) => a + b, 0)
    return { total, missing, perPass: total != null && passed.count ? total / passed.count : null }
  }
  return {
    passed, passRate: rows.length ? passed.count / rows.length : null,
    firstSelected: count(available, r => r.attempt.calls?.[0]?.selected),
    selected: count(available.filter(r => r.score.selected != null), r => r.score.selected),
    valid: count(calls, c => c.valid), retrieved: count(available.filter(r => r.score.retrieved != null), r => r.score.retrieved),
    skipped: count(available, r => r.attempt.calls?.length === 0),
    recovered: count(available, r => r.attempt.selection?.recovered),
    supportUnknown: available.reduce((n, r) => n + (r.score.unknown?.length ?? 0), 0),
    supported: {
      count: available.reduce((n, r) => n + r.score.supported.length, 0),
      total: available.reduce((n, r) => n + r.score.supported.length + r.score.unsupported.length, 0),
    },
    materialErrors: count(rows.filter(r => r.material != null), r => r.material),
    premiseHandled: count(rows.filter(r => r.premiseHandled != null), r => r.premiseHandled),
    accessibilityErrors: count(known, r => r.accessibility),
    medianMs: median(rows.map(r => r.attempt.elapsedMs).filter(Number.isFinite)),
    elapsedMs: resource(a => a.elapsedMs), tokens: resource(a => a.tokens), cost: resource(a => a.cost),
    calls: resource(a => a.calls?.length),
    estimatedContextTokens: resource(a => a.contextBytes == null ? null : a.contextBytes / 4),
  }
}

export function summarize(questions, trials) {
  const counts = { improved: 0, regressed: 0, tied: 0, incomplete: 0, excluded: 0 }
  const complete = []
  const pairs = []
  for (const [pairId, rows] of Map.groupBy(trials, r => r.pairId)) {
    const A = rows.find(r => r.condition === 'A')
    const B = rows.find(r => r.condition === 'B')
    if (!A || !B || rows.length !== 2 || A.caseId !== B.caseId) throw new Error('Invalid pair ' + pairId)
    let outcome
    if (rows.some(r => r.reason === 'unresolved reference')) outcome = 'excluded'
    else if (A.reason || B.reason) outcome = 'incomplete'
    else {
      complete.push(A, B)
      outcome = A.decision === B.decision ? 'tied' : B.decision === 'pass' ? 'improved' : 'regressed'
    }
    counts[outcome]++
    pairs.push({ pairId, outcome, reasons: rows.filter(r => r.reason).map(r => [r.id, r.reason]),
      accessibilityRegression: A.accessibility == null || B.accessibility == null ? null : !A.accessibility && B.accessibility })
  }
  function cards(rows) {
    return { A: card(rows.filter(r => r.condition === 'A')), B: card(rows.filter(r => r.condition === 'B')) }
  }
  const cases = questions.map(({ id }) => {
    const { A, B } = cards(complete.filter(r => r.caseId === id))
    return { id, A, B, deltaPP: A.passRate == null ? null : (B.passRate - A.passRate) * 100 }
  })
  const included = cases.filter(c => c.deltaPP != null)
  return {
    counts, pairs, cases, ...cards(complete),
    skipped: trials.filter(r => r.condition === 'B' && r.attempt?.calls?.length === 0).map(r => r.id),
    deltaPP: included.length ? included.reduce((sum, c) => sum + c.deltaPP, 0) / included.length : null,
  }
}
