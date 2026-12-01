import type { AlgorithmId, AlgorithmInfo } from '../../api/types'
import { Panel } from '../ui/Panel'

interface AlgorithmSelectorProps {
  algorithms: AlgorithmInfo[]
  selectedId: AlgorithmId
  onSelect: (id: AlgorithmId) => void
}

const GROUPS = [
  { kind: 'sort', label: 'Sorting' },
  { kind: 'search', label: 'Searching' },
] as const

/** Native radio inputs, so arrow keys move between algorithms as users expect. */
export function AlgorithmSelector({ algorithms, selectedId, onSelect }: AlgorithmSelectorProps) {
  return (
    <Panel title="Algorithm">
      <fieldset className="space-y-4">
        <legend className="sr-only">Algorithm</legend>
        {GROUPS.map((group) => (
          <div key={group.kind}>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">{group.label}</p>
            <div className="grid gap-2">
              {algorithms
                .filter((a) => a.kind === group.kind)
                .map((a) => {
                  const checked = a.id === selectedId
                  return (
                    <label
                      key={a.id}
                      className={`block cursor-pointer rounded-lg border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-400 ${
                        checked
                          ? 'border-sky-500/60 bg-sky-500/10'
                          : 'border-slate-800 bg-slate-900 hover:border-slate-600'
                      }`}
                    >
                      <input
                        type="radio"
                        name="algorithm"
                        value={a.id}
                        checked={checked}
                        onChange={() => onSelect(a.id)}
                        className="sr-only"
                      />
                      <span className="flex items-center justify-between gap-2">
                        <span className={`text-sm font-medium ${checked ? 'text-sky-200' : 'text-slate-100'}`}>{a.name}</span>
                        <span className="font-mono text-[11px] text-slate-400">avg {a.complexity.average}</span>
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-slate-400">{a.summary}</span>
                    </label>
                  )
                })}
            </div>
          </div>
        ))}
      </fieldset>
    </Panel>
  )
}
