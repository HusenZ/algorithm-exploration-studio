import { type Dispatch, useEffect, useReducer } from 'react'

import { initialPlayback, type PlaybackAction, playbackReducer, type PlaybackState } from './playback'

/**
 * Playback state for one trace. `traceKey` identifies the trace: changing it
 * rewinds to the start. While playing, a timer dispatches one `tick` per step.
 */
export function usePlayback(total: number, traceKey: string): [PlaybackState, Dispatch<PlaybackAction>] {
  const [state, dispatch] = useReducer(playbackReducer, total, (t) => initialPlayback(t))

  useEffect(() => {
    dispatch({ type: 'load', total })
  }, [total, traceKey])

  useEffect(() => {
    if (!state.playing) return
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 1000 / state.speed)
    return () => window.clearInterval(timer)
  }, [state.playing, state.speed])

  return [state, dispatch]
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return target.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/** Space: play/pause, arrows: step, Home/End: jump. Ignored while typing in a form control. */
export function usePlaybackShortcuts(dispatch: Dispatch<PlaybackAction>, enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isEditable(e.target)) return
      // Space on a focused button already clicks it; handling it here too would act twice.
      if (e.key === ' ' && e.target instanceof HTMLButtonElement) return
      const action: PlaybackAction | null =
        e.key === ' '
          ? { type: 'toggle' }
          : e.key === 'ArrowRight'
            ? { type: 'next' }
            : e.key === 'ArrowLeft'
              ? { type: 'prev' }
              : e.key === 'Home'
                ? { type: 'reset' }
                : e.key === 'End'
                  ? { type: 'end' }
                  : null
      if (action) {
        e.preventDefault()
        dispatch(action)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch, enabled])
}
