import { useEffect, useMemo } from 'react'

import type { AlgorithmInfo, Trace } from '../../api/types'
import { usePlayback, usePlaybackShortcuts } from '../../hooks/usePlayback'
import { plural } from '../../lib/format'
import { TraceReplayer, verifyReplay } from '../../lib/replay'
import { buildStepView } from '../../lib/stepView'
import { ErrorNotice } from '../ui/ErrorNotice'
import { CheckIcon } from '../ui/icons'
import { Panel } from '../ui/Panel'
import { ArrayVisualizer } from './ArrayVisualizer'
import { DecisionInspector } from './DecisionInspector'
import { Legend } from './Legend'
import { MergeBuffers } from './MergeBuffers'
import { PlaybackControls } from './PlaybackControls'
import { StepTimeline } from './StepTimeline'

interface TracePlayerProps {
  trace: Trace
  algorithm: AlgorithmInfo
  /** When false (e.g. another tab is showing) playback pauses and shortcuts are off. */
  active?: boolean
}

function useReplay(trace: Trace) {
  return useMemo(() => {
    try {
      const replayer = new TraceReplayer(trace.initial_state, trace.events)
      return { replayer, verification: verifyReplay(trace, replayer), error: null }
    } catch (error) {
      return { replayer: null, verification: null, error: error instanceof Error ? error.message : String(error) }
    }
  }, [trace])
}

export function TracePlayer({ trace, algorithm, active = true }: TracePlayerProps) {
  const replay = useReplay(trace)
  const [playback, dispatch] = usePlayback(trace.events.length, trace.execution_id)
  usePlaybackShortcuts(dispatch, active && replay.replayer !== null)

  useEffect(() => {
    if (!active) dispatch({ type: 'pause' })
  }, [active, dispatch])

  const position = Math.min(playback.position, trace.events.length)
  const view = useMemo(
    () => (replay.replayer ? buildStepView(trace, position, replay.replayer.stateAt(position)) : null),
    [replay, trace, position],
  )

  if (!replay.replayer || !replay.verification || !view) {
    return <ErrorNotice title="This trace could not be replayed" message={replay.error ?? 'Unknown replay error'} />
  }

  const { verification } = replay

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">
        <Panel
          title="Execution"
          heading={
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span>{algorithm.name}</span>
              <span className="text-xs font-normal text-slate-400">
                n = {trace.initial_state.length}
                {trace.target !== null && ` · target ${trace.target}`} · {plural(trace.events.length, 'event')}
              </span>
            </span>
          }
          actions={
            <span
              title={verification.message}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ring-1 ring-inset ${
                verification.ok
                  ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30'
                  : 'bg-rose-400/10 text-rose-300 ring-rose-400/30'
              }`}
            >
              {verification.ok && <CheckIcon />}
              {verification.ok ? 'Replay verified' : 'Replay mismatch'}
            </span>
          }
        >
          <ArrayVisualizer view={view} />
          {view.buffers && <MergeBuffers buffers={view.buffers} eventType={view.event?.event_type ?? null} />}
          <div className="mt-4 border-t border-slate-800 pt-3">
            <Legend />
          </div>
        </Panel>

        <Panel title="Playback">
          <div className="space-y-4">
            <PlaybackControls state={playback} dispatch={dispatch} />
            <StepTimeline
              events={trace.events}
              position={position}
              onSeek={(p) => dispatch({ type: 'seek', position: p })}
            />
            <p className="text-xs text-slate-500">
              Keyboard: Space play/pause · ← → step · Home reset · End jump to end
            </p>
          </div>
        </Panel>
      </div>

      <DecisionInspector
        view={view}
        trace={trace}
        replayedFoundIndex={replay.replayer.foundIndex}
        verification={verification}
      />
    </div>
  )
}
