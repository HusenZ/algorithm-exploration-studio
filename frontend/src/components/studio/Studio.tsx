import { useState } from 'react'

import { type ApiError, api, toApiError } from '../../api/client'
import type { AlgorithmCatalog, AlgorithmId, CreateExecutionRequest, ExecutionSummary, Trace } from '../../api/types'
import { TracePlayer } from '../player/TracePlayer'
import { AlgorithmSelector } from './AlgorithmSelector'
import { InputEditor } from './InputEditor'

export interface LoadedExecution {
  summary: ExecutionSummary
  trace: Trace
}

interface StudioProps {
  catalog: AlgorithmCatalog
  selectedId: AlgorithmId
  onSelect: (id: AlgorithmId) => void
  loaded: LoadedExecution | null
  onExecuted: (execution: LoadedExecution) => void
  active: boolean
}

export function Studio({ catalog, selectedId, onSelect, loaded, onExecuted, active }: StudioProps) {
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<ApiError | null>(null)

  const algorithm = catalog.algorithms.find((a) => a.id === selectedId) ?? catalog.algorithms[0]
  const traceAlgorithm = loaded ? catalog.algorithms.find((a) => a.id === loaded.trace.algorithm) : undefined

  const run = async (request: CreateExecutionRequest) => {
    setRunning(true)
    setRunError(null)
    try {
      const summary = await api.createExecution(request)
      const trace = await api.getTrace(summary.id)
      onExecuted({ summary, trace })
    } catch (error) {
      setRunError(toApiError(error))
    } finally {
      setRunning(false)
    }
  }

  if (!algorithm) return null

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="space-y-6">
        <AlgorithmSelector
          algorithms={catalog.algorithms}
          selectedId={selectedId}
          onSelect={(id) => {
            onSelect(id)
            setRunError(null)
          }}
        />
        <InputEditor
          algorithm={algorithm}
          limits={catalog.limits}
          running={running}
          serverError={runError}
          onRun={run}
          onEdit={() => setRunError(null)}
        />
      </div>

      {loaded && traceAlgorithm ? (
        <TracePlayer key={loaded.trace.execution_id} trace={loaded.trace} algorithm={traceAlgorithm} active={active} />
      ) : (
        <section
          aria-label="No execution loaded"
          className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 p-8 text-center"
        >
          <p className="text-base font-medium text-slate-200">No execution loaded yet</p>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Pick an algorithm, enter an array, and press Run. The backend executes it and records every comparison,
            swap and write, which you can then step through here.
          </p>
        </section>
      )}
    </div>
  )
}
