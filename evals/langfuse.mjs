import { isDeepStrictEqual } from 'node:util'
import { LangfuseClient } from '@langfuse/client'
import { LangfuseSpanProcessor } from '@langfuse/otel'
import { trace } from '@opentelemetry/api'
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node'
import { cases } from './cases.mjs'

const name = 'uswds-mcp'

export function client() {
  for (const key of ['LANGFUSE_PUBLIC_KEY', 'LANGFUSE_SECRET_KEY', 'LANGFUSE_BASE_URL']) {
    if (!process.env[key]?.trim()) throw new Error(`Set ${key} in .env.langfuse`)
  }
  return new LangfuseClient()
}

function itemFor({ id, prompt, calls, optional = [], answer = [], correction }) {
  return {
    id: `${name}-${id}`, datasetName: name, input: prompt,
    expectedOutput: { calls, optional, ...(correction && { correction }), answer: answer.map(pattern => pattern.toString()) },
    metadata: { caseId: id },
  }
}

function matches(item, expected) {
  return item?.status === 'ACTIVE' && item.input === expected.input
    && isDeepStrictEqual(item.expectedOutput, expected.expectedOutput)
}

export async function syncDataset(lf) {
  let dataset
  try {
    dataset = await lf.dataset.get(name)
  } catch (error) {
    if (error.statusCode !== 404) throw error
    await lf.api.datasets.create({ name, description: 'Synthetic USWDS MCP agent evaluations' })
    dataset = { items: [] }
  }
  let changed = 0
  for (const fixture of cases) {
    const expected = itemFor(fixture)
    if (matches(dataset.items.find(item => item.id === expected.id), expected)) continue
    await lf.dataset.createItem({ ...expected, status: 'ACTIVE' })
    changed++
  }
  return changed
}

// Only reviewed, version-controlled prompts may reach the model or the MCP.
export async function runExperiment(lf, selected, metadata, run) {
  const { items } = await lf.dataset.get(name)
  const fixtures = new Map()
  const data = selected.map(fixture => {
    const expected = itemFor(fixture)
    fixtures.set(expected.id, fixture)
    const item = items.find(entry => entry.id === expected.id)
    if (!matches(item, expected)) throw new Error(`Missing or stale ${fixture.id}. Run pnpm eval:sync`)
    return item
  })
  // The SDK skips failed items. Stop spending after the first provider error.
  const scores = []
  let failure
  const result = await lf.experiment.run({
    name, runName: `${metadata.model} ${metadata.started}`, metadata, data, maxConcurrency: 1,
    async task(item) {
      if (failure) throw failure
      try {
        const context = trace.getActiveSpan()?.spanContext()
        if (!context) throw new Error('Missing Langfuse experiment span')
        const output = await run(fixtures.get(item.id))
        scores.push({
          traceId: context.traceId, observationId: context.spanId,
          name: metadata.rescoredFrom ? 'calls_and_answer_passed' : 'case_passed',
          value: output.failures.length ? 0 : 1,
          dataType: 'BOOLEAN', comment: output.failures.join('; ') || 'Passed',
        })
        return output
      } catch (error) {
        failure = error
        throw error
      }
    },
    // SDK evaluators log rejected uploads and still return local scores.
    evaluators: [],
  })
  // Await the public API response, including partial acceptance (HTTP 207).
  for (let i = 0; i < scores.length; i += 100) {
    const batch = scores.slice(i, i + 100)
    const receipt = await lf.api.scores.create(batch)
    if (receipt?.message !== 'Accepted' && !(receipt?.rejected === 0 && receipt.accepted === batch.length)) {
      throw new Error(`Langfuse did not accept all ${batch.length} scores`)
    }
  }
  if (failure) throw failure
  if (result.itemResults.length !== data.length || scores.length !== data.length) {
    throw new Error('Langfuse skipped a case or score')
  }
  return result.experimentUrl
}

export async function withTracing(callback) {
  const lf = client()
  const provider = new NodeTracerProvider({ spanProcessors: [new LangfuseSpanProcessor()] })
  provider.register()
  try {
    return await callback(lf)
  } finally {
    await Promise.all([provider.shutdown(), lf.shutdown()])
  }
}
