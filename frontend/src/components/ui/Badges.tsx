import type { AlgorithmKind, EventType } from '../../api/types'
import { EVENT_STYLES } from '../../lib/eventStyles'

const pill = 'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset'

export function EventBadge({ type }: { type: EventType }) {
  const style = EVENT_STYLES[type]
  return <span className={`${pill} ${style.badge}`}>{style.label}</span>
}

export function KindBadge({ kind }: { kind: AlgorithmKind }) {
  return kind === 'sort' ? (
    <span className={`${pill} bg-indigo-400/10 text-indigo-300 ring-indigo-400/30`}>Sorting</span>
  ) : (
    <span className={`${pill} bg-teal-400/10 text-teal-300 ring-teal-400/30`}>Searching</span>
  )
}

export function NeutralBadge({ children }: { children: string }) {
  return <span className={`${pill} bg-slate-700/40 text-slate-300 ring-slate-600/50`}>{children}</span>
}
