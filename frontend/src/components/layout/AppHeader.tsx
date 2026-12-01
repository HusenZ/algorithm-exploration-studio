import type { HealthResponse } from '../../api/types'
import type { ApiState } from '../../hooks/useApi'
import { LogoMark } from '../ui/icons'

export type View = 'dashboard' | 'studio'

const TABS: { id: View; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'studio', label: 'Studio' },
]

function BackendStatus({ health }: { health: ApiState<HealthResponse> }) {
  const [dot, text, title] = health.data
    ? ['bg-emerald-400', `Backend v${health.data.version}`, 'Connected to the backend']
    : health.error
      ? ['bg-rose-500', 'Backend offline', health.error.message]
      : ['bg-slate-500', 'Connecting…', 'Checking the backend']
  return (
    <span className="flex items-center gap-2 text-xs text-slate-400" title={title}>
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
      {text}
    </span>
  )
}

interface AppHeaderProps {
  view: View
  onNavigate: (view: View) => void
  health: ApiState<HealthResponse>
}

export function AppHeader({ view, onNavigate, health }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] items-center gap-8 px-6 py-3">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-slate-100">Algorithm Studio</p>
            <p className="text-xs text-slate-500">Exploration &amp; debugging</p>
          </div>
        </div>
        <nav aria-label="Main" className="flex gap-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-current={view === tab.id ? 'page' : undefined}
              onClick={() => onNavigate(tab.id)}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                view === tab.id ? 'bg-slate-800 text-slate-50' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto">
          <BackendStatus health={health} />
        </div>
      </div>
    </header>
  )
}
