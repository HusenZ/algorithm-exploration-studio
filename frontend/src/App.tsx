import { useCallback, useState } from 'react'

import { api, toApiError } from './api/client'
import type { AlgorithmId, ExecutionSummary } from './api/types'
import { Dashboard } from './components/dashboard/Dashboard'
import { AppHeader, type View } from './components/layout/AppHeader'
import { type LoadedExecution, Studio } from './components/studio/Studio'
import { ErrorNotice } from './components/ui/ErrorNotice'
import { useApi } from './hooks/useApi'

export default function App() {
  const [view, setView] = useState<View>('dashboard')
  const [selectedId, setSelectedId] = useState<AlgorithmId>('bubble_sort')
  const [loaded, setLoaded] = useState<LoadedExecution | null>(null)
  const [replayError, setReplayError] = useState<string | null>(null)
  // Bumped after every run so the dashboard and status indicator refetch.
  const [runCount, setRunCount] = useState(0)

  const catalog = useApi(api.algorithms)
  const health = useApi(api.health, [runCount, view])
  const executions = useApi(() => api.listExecutions(20), [runCount, view])

  const handleExecuted = useCallback((execution: LoadedExecution) => {
    setLoaded(execution)
    setRunCount((n) => n + 1)
  }, [])

  const openStudio = (id?: AlgorithmId) => {
    if (id) setSelectedId(id)
    setView('studio')
  }

  const replay = async (summary: ExecutionSummary) => {
    setReplayError(null)
    try {
      const trace = await api.getTrace(summary.id)
      setSelectedId(summary.algorithm)
      setLoaded({ summary, trace })
      setView('studio')
    } catch (error) {
      setReplayError(toApiError(error).message)
    }
  }

  return (
    <div className="min-h-screen">
      <AppHeader view={view} onNavigate={setView} health={health} />
      <main className="mx-auto max-w-[1600px] px-6 py-6">
        {catalog.error ? (
          <ErrorNotice
            title="Could not load the algorithm catalog"
            message={catalog.error.message}
            onRetry={() => {
              // Everything fetched at startup failed together, so retry it together;
              // otherwise a stale error from the outage stays on the dashboard.
              catalog.reload()
              health.reload()
              executions.reload()
            }}
          />
        ) : !catalog.data ? (
          <p className="py-20 text-center text-sm text-slate-500">Loading…</p>
        ) : (
          <>
            {view === 'dashboard' && (
              <Dashboard
                catalog={catalog.data}
                executions={executions}
                health={health}
                replayError={replayError}
                onExplore={openStudio}
                onReplay={replay}
                onOpenStudio={() => openStudio()}
              />
            )}
            {/* The studio stays mounted while hidden so playback position survives tab switches. */}
            <div hidden={view !== 'studio'}>
              <Studio
                catalog={catalog.data}
                selectedId={selectedId}
                onSelect={setSelectedId}
                loaded={loaded}
                onExecuted={handleExecuted}
                active={view === 'studio'}
              />
            </div>
          </>
        )}
      </main>
    </div>
  )
}
