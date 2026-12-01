import type { Dispatch, ReactNode } from 'react'

import { type PlaybackAction, type PlaybackState, type Speed, SPEEDS } from '../../hooks/playback'
import { EndIcon, PauseIcon, PlayIcon, ResetIcon, StepBackIcon, StepForwardIcon } from '../ui/icons'
import { button } from '../ui/styles'

interface IconButtonProps {
  label: string
  shortcut: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}

function IconButton({ label, shortcut, disabled, onClick, children }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} title={`${label} (${shortcut})`} className={button.icon} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}

interface PlaybackControlsProps {
  state: PlaybackState
  dispatch: Dispatch<PlaybackAction>
}

export function PlaybackControls({ state, dispatch }: PlaybackControlsProps) {
  const atStart = state.position === 0
  const atEnd = state.position >= state.total
  const playLabel = state.playing ? 'Pause' : 'Play'

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <div role="group" aria-label="Playback controls" className="flex items-center gap-2">
        <IconButton label="Reset" shortcut="Home" disabled={atStart} onClick={() => dispatch({ type: 'reset' })}>
          <ResetIcon />
        </IconButton>
        <IconButton label="Previous step" shortcut="←" disabled={atStart} onClick={() => dispatch({ type: 'prev' })}>
          <StepBackIcon />
        </IconButton>
        <button
          type="button"
          aria-label={playLabel}
          title={`${state.playing ? 'Pause' : atEnd ? 'Replay from the start' : 'Play'} (Space)`}
          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-sky-500 text-slate-950 shadow transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          disabled={state.total === 0}
          onClick={() => dispatch({ type: 'toggle' })}
        >
          {state.playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <IconButton label="Next step" shortcut="→" disabled={atEnd} onClick={() => dispatch({ type: 'next' })}>
          <StepForwardIcon />
        </IconButton>
        <IconButton label="Jump to end" shortcut="End" disabled={atEnd} onClick={() => dispatch({ type: 'end' })}>
          <EndIcon />
        </IconButton>
      </div>

      <div className="flex items-center gap-2 text-sm text-slate-400">
        <span aria-hidden="true">Speed</span>
        <select
          aria-label="Playback speed"
          className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
          value={state.speed}
          onChange={(e) => dispatch({ type: 'setSpeed', speed: Number(e.target.value) as Speed })}
        >
          {SPEEDS.map((speed) => (
            <option key={speed} value={speed}>
              {speed} steps/s
            </option>
          ))}
        </select>
      </div>

      <p className="ml-auto text-sm tabular-nums text-slate-400">
        Step <span className="font-semibold text-slate-100">{state.position}</span> of {state.total}
      </p>
    </div>
  )
}
