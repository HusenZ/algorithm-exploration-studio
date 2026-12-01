import { Fragment } from 'react'

import type { Trace } from '../../api/types'
import { ROLE_CHIP } from '../../lib/eventStyles'
import { formatValue, plural } from '../../lib/format'
import type { Verification } from '../../lib/replay'
import type { StepView } from '../../lib/stepView'
import { EventBadge, NeutralBadge } from '../ui/Badges'

const heading = 'mb-2 text-xs font-medium uppercase tracking-wide text-slate-500'

interface DecisionInspectorProps {
  view: StepView
  trace: Trace
  replayedFoundIndex: number | null
  verification: Verification
}

/**
 * Everything shown here comes from the recorded event at the current step and
 * the array rebuilt by replay. No text is generated on the client.
 */
export function DecisionInspector({ view, trace, replayedFoundIndex, verification }: DecisionInspectorProps) {
  const { event } = view
  const counters = event?.metadata ?? { comparisons: 0, swaps: 0, writes: 0 }
  const variables = Object.entries(event?.variables ?? {})

  return (
    <aside
      aria-label="Decision inspector"
      className="self-start rounded-xl border border-slate-800 bg-slate-900/60 xl:sticky xl:top-20"
    >
      <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-100">Decision inspector</h2>
        <span className="font-mono text-xs text-slate-400">
          step {view.position} / {view.total}
        </span>
      </header>

      <div className="space-y-5 p-4">
        <section aria-label="Current step">
          <div className="flex items-center gap-2">
            {event ? <EventBadge type={event.event_type} /> : <NeutralBadge>Initial state</NeutralBadge>}
            <span className="text-xs text-slate-500">{event ? `event #${event.step_id}` : 'no events applied yet'}</span>
          </div>
          <p data-testid="step-description" className="mt-3 rounded-lg bg-slate-950/70 p-3 text-sm leading-relaxed text-slate-100">
            {event
              ? event.description
              : `This is the input as submitted. Press Play or Next to apply the first of ${plural(view.total, 'event')}.`}
          </p>
        </section>

        {event && event.mutations.length > 0 && (
          <section aria-label="State changes">
            <h3 className={heading}>Changes at this step</h3>
            <ul className="space-y-1 font-mono text-xs">
              {event.mutations.map((m) => (
                <li key={m.index} className="text-slate-200">
                  a[{m.index}]: <span className="text-slate-500">{m.old}</span> → <span className="text-violet-300">{m.new}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Variables">
          <h3 className={heading}>Variables</h3>
          {variables.length > 0 ? (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-mono text-xs">
              {variables.map(([name, value]) => (
                <Fragment key={name}>
                  <dt className="text-slate-400">{name}</dt>
                  <dd className="break-words text-slate-100">{formatValue(value)}</dd>
                </Fragment>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-slate-500">No variables recorded at this step.</p>
          )}
        </section>

        <section aria-label="Operation counters">
          <h3 className={heading}>Operations so far</h3>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                ['Comparisons', counters.comparisons],
                ['Swaps', counters.swaps],
                ['Writes', counters.writes],
              ] as const
            ).map(([name, value]) => (
              <div key={name} className="rounded-lg bg-slate-950/60 px-2 py-2">
                <dt className="text-[11px] text-slate-500">{name}</dt>
                <dd className="font-mono text-lg tabular-nums text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-label="Array state">
          <h3 className={heading}>Array state</h3>
          {view.state.length === 0 ? (
            <p className="text-xs text-slate-500">The array is empty.</p>
          ) : (
            <ol className="flex flex-wrap gap-1 font-mono text-xs">
              {view.state.map((value, i) => {
                const role = view.roles[i]
                const style = role
                  ? ROLE_CHIP[role]
                  : view.dimmed[i]
                    ? 'bg-slate-900 text-slate-600'
                    : view.settled[i]
                      ? 'bg-emerald-900/60 text-emerald-200'
                      : 'bg-slate-800 text-slate-200'
                return (
                  <li key={i} title={`a[${i}] = ${value}`} className={`min-w-8 rounded px-1.5 py-1 text-center ${style}`}>
                    {value}
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        {view.isFinal && (
          <section aria-label="Result" className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-emerald-300">Result</h3>
            {trace.target === null ? (
              <p className="break-words font-mono text-sm text-slate-100">[{view.state.join(', ')}]</p>
            ) : replayedFoundIndex !== null ? (
              <p className="text-sm text-slate-100">
                Target <strong>{trace.target}</strong> found at index <strong>{replayedFoundIndex}</strong>.
              </p>
            ) : (
              <p className="text-sm text-slate-100">
                Target <strong>{trace.target}</strong> is not in the array.
              </p>
            )}
            <p className="mt-1.5 text-xs text-slate-400">
              {plural(trace.stats.comparisons, 'comparison')} · {plural(trace.stats.swaps, 'swap')} ·{' '}
              {plural(trace.stats.writes, 'write')} · {plural(trace.stats.steps, 'event')}
            </p>
            <p className={`mt-2 text-xs ${verification.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{verification.message}</p>
          </section>
        )}
      </div>
    </aside>
  )
}
