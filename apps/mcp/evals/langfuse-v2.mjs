import { experiment, syncItems } from './langfuse.mjs'
import { dataset, digest, revision, rubric } from './fixtures-v2.mjs'
import { decisions } from './rubrics-v2.mjs'

function itemFor(task) {
  return {
    id: dataset + '-' + task.id, datasetName: dataset, input: task.prompt,
    expectedOutput: { ...rubric(task), revision: revision(task) },
    metadata: { caseId: task.id },
  }
}

export function syncDecisions(lf) {
  return syncItems(lf, dataset, decisions.filter(d => !d.unresolved.length).map(itemFor))
}

export async function publish(lf, report) {
  const { runId, manifest, trials } = report
  const graded = trials.filter(t => !t.reason && t.decision)
  const groups = Map.groupBy(graded, t => t.condition + '-' + t.pairId.split(':').at(-1))
  const urls = []
  if (!groups.size) throw new Error('No graded trials')
  const reportId = digest(report)
  for (const [group, selected] of groups) {
    const metadata = {
      runId, reportId, group, model: manifest.model, build: manifest.build,
      catalogDigest: manifest.catalogDigest, dataRelease: manifest.dataRelease,
      scoreVersion: selected[0].scoreVersion, deltaPP: report.deltaPP, counts: report.counts,
    }
    const url = await experiment(lf, {
      name: dataset, runName: dataset + '-' + reportId + '-' + group, metadata, selected,
      itemFor: trial => itemFor(decisions.find(d => d.id === trial.caseId)),
      run: trial => trial,
      score: trial => ({
        name: 'v2_answer_passed', dataType: 'BOOLEAN', value: Number(trial.decision === 'pass'),
        comment: trial.id + ' ' + (trial.answerId ?? trial.status),
      }),
    })
    urls.push(url)
  }
  return urls
}
