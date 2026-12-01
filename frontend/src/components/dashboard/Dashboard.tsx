import type { AlgorithmCatalog, AlgorithmId, ExecutionSummary, HealthResponse } from '../../api/types'
import type { ApiState } from '../../hooks/useApi'
import { formatTime, previewArray } from '../../lib/format'
import { KindBadge, NeutralBadge } from '../ui/Badges'
import { ErrorNotice } from '../ui/ErrorNotice'
import { button } from '../ui/styles'

interface DashboardProps {
  catalog: AlgorithmCatalog
  executions: ApiState<{ executions: ExecutionSummary[] }>
  health: ApiState<HealthResponse>
  replayError: string | null
  onExplore: (id: AlgorithmId) => void
  onReplay: (summary: ExecutionSummary) => void
  onOpenStudio: () => void
}

function resultText(summary: ExecutionSummary): string {
  if (summary.kind === 'sort') return previewArray(summary.result.final_state, 8)
  return summary.result.found_index === null ? 'not found' : `found at index ${summary.result.found_index}`
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-100">{value}</dd>
      <dd className="mt-0.5 text-xs text-slate-500">{hint}</dd>
    </div>
  )
}

export function Dashboard({ catalog, executions, health, replayError, onExplore, onReplay, onOpenStudio }: DashboardProps) {
  const runs = executions.data?.executions ?? []

  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold text-slate-50">Step through real algorithm executions</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Every run is executed by the backend engine and recorded as an ordered trace of comparisons, swaps, writes
            and decisions. Replay it forwards or backwards, inspect the variables behind each decision, and check that
            the replayed result matches the engine's.
          </p>
        </div>
        <button type="button" className={`${button.primary} shrink-0 px-5 py-2.5`} onClick={onOpenStudio}>
          Open the studio
        </button>
      </section>

      <dl aria-label="Overview" className="grid gap-4 sm:grid-cols-3">
        <Stat label="Algorithms" value={String(catalog.algorithms.length)} hint="3 sorting · 2 searching" />
        <Stat
          label="Runs stored"
          value={health.data ? String(health.data.stored_executions) : '–'}
          hint="Kept in backend memory until it restarts"
        />
        <Stat
          label="Input limit"
          value={`${catalog.limits.max_length}`}
          hint={`values from ${catalog.limits.min_value} to ${catalog.limits.max_value}`}
        />
      </dl>

      <section aria-labelledby="catalog-heading">
        <h2 id="catalog-heading" className="mb-4 text-lg font-semibold text-slate-100">
          Algorithms
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {catalog.algorithms.map((a) => (
            <article key={a.id} aria-label={a.name} className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold text-slate-100">{a.name}</h3>
                <KindBadge kind={a.kind} />
              </div>
              <p className="mt-2 flex-1 text-sm text-slate-400">{a.summary}</p>
              <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
                {(
                  [
                    ['Best', a.complexity.best],
                    ['Average', a.complexity.average],
                    ['Worst', a.complexity.worst],
                    ['Space', a.complexity.space],
                  ] as const
                ).map(([name, value]) => (
                  <div key={name} className="rounded-md bg-slate-950/60 px-1 py-1.5">
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">{name}</dt>
                    <dd className="font-mono text-xs text-slate-200">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex min-h-6 flex-wrap gap-1.5">
                {a.requires_target && <NeutralBadge>needs a target</NeutralBadge>}
                {a.requires_sorted_input && <NeutralBadge>needs ascending input</NeutralBadge>}
              </div>
              <button type="button" className={`${button.secondary} mt-4`} onClick={() => onExplore(a.id)}>
                Explore {a.name}
              </button>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="recent-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="recent-heading" className="text-lg font-semibold text-slate-100">
            Recent executions
          </h2>
          <button type="button" className={button.secondary} onClick={executions.reload}>
            Refresh
          </button>
        </div>
        {replayError && <ErrorNotice title="Could not load that trace" message={replayError} />}
        {executions.error ? (
          <ErrorNotice title="Could not load recent executions" message={executions.error.message} onRetry={executions.reload} />
        ) : runs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">
            {executions.loading ? 'Loading…' : 'No executions yet. Runs you start in the studio appear here.'}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Time</th>
                  <th className="px-4 py-2.5 font-medium">Algorithm</th>
                  <th className="px-4 py-2.5 font-medium">Input</th>
                  <th className="px-4 py-2.5 font-medium">Result</th>
                  <th className="px-4 py-2.5 text-right font-medium">Events</th>
                  <th className="px-4 py-2.5 text-right font-medium">Compares</th>
                  <th className="px-4 py-2.5 text-right font-medium">Swaps</th>
                  <th className="px-4 py-2.5 text-right font-medium">Writes</th>
                  <th className="px-4 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {runs.map((run) => (
                  <tr key={run.id} className="bg-slate-950/40">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-400">{formatTime(run.created_at)}</td>
                    <td className="px-4 py-2.5 text-slate-200">{run.algorithm_name}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-300">
                      {previewArray(run.input, 8)}
                      {run.target !== null && <span className="text-slate-500"> · target {run.target}</span>}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-300">{resultText(run)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{run.stats.steps}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{run.stats.comparisons}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{run.stats.swaps}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{run.stats.writes}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        className={button.chip}
                        onClick={() => onReplay(run)}
                        aria-label={`Replay ${run.algorithm_name} run from ${formatTime(run.created_at)}`}
                      >
                        Replay
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
