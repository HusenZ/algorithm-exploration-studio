import type { EventType } from '../../api/types'
import type { MergeBuffers as Buffers } from '../../lib/stepView'

interface RunProps {
  title: string
  values: number[]
  pointer: number | null
  pointerName: string
  comparing: boolean
}

function Run({ title, values, pointer, pointerName, comparing }: RunProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
      <p className="mb-2 font-mono text-xs text-slate-400">{title}</p>
      <ol className="flex flex-wrap gap-1">
        {values.map((value, idx) => {
          const isHead = pointer === idx
          const consumed = pointer !== null && idx < pointer
          const style = isHead
            ? comparing
              ? 'bg-amber-400 text-slate-950'
              : 'bg-sky-400 text-slate-950'
            : consumed
              ? 'bg-slate-800/60 text-slate-600 line-through'
              : 'bg-slate-800 text-slate-200'
          return (
            <li key={idx} className={`min-w-8 rounded px-2 py-1 text-center font-mono text-xs ${style}`}>
              {value}
            </li>
          )
        })}
      </ol>
      <p className="mt-1.5 font-mono text-[11px] text-slate-500">
        {pointerName} = {pointer ?? 'not started'}
        {pointer !== null && pointer >= values.length && ' (run exhausted)'}
      </p>
    </div>
  )
}

/** Merge sort's auxiliary buffers, which live outside the array, with their read pointers. */
export function MergeBuffers({ buffers, eventType }: { buffers: Buffers; eventType: EventType | null }) {
  const { left, right, lo, mid, hi, i, j } = buffers
  const comparing = eventType === 'compare'
  return (
    <section aria-label="Merge buffers" className="mt-4">
      <p className="mb-2 text-xs text-slate-400">
        Merging into a[{lo}..{hi}]. Consumed values are struck through; the highlighted value is the next candidate.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Run title={`left = a[${lo}..${mid}]`} values={left} pointer={i} pointerName="i" comparing={comparing} />
        <Run title={`right = a[${mid + 1}..${hi}]`} values={right} pointer={j} pointerName="j" comparing={comparing} />
      </div>
    </section>
  )
}
