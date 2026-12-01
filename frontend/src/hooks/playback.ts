/**
 * Pure playback state machine. `position` counts applied events:
 * 0 is the input before any event and `total` is the end of the trace.
 */

export const SPEEDS = [1, 2, 5, 10, 20, 50] as const
export type Speed = (typeof SPEEDS)[number]

export interface PlaybackState {
  position: number
  total: number
  playing: boolean
  /** Steps per second while playing. */
  speed: Speed
}

export type PlaybackAction =
  | { type: 'load'; total: number }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'toggle' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'reset' }
  | { type: 'end' }
  | { type: 'seek'; position: number }
  | { type: 'tick' }
  | { type: 'setSpeed'; speed: Speed }

export const DEFAULT_SPEED: Speed = 5

export function initialPlayback(total = 0, speed: Speed = DEFAULT_SPEED): PlaybackState {
  return { position: 0, total, playing: false, speed }
}

function clamp(position: number, total: number): number {
  return Math.min(total, Math.max(0, Math.round(position)))
}

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case 'load':
      return { ...state, position: 0, total: Math.max(0, action.total), playing: false }
    case 'play':
      if (state.total === 0) return state
      // Pressing play at the end replays from the start.
      return { ...state, playing: true, position: state.position >= state.total ? 0 : state.position }
    case 'pause':
      return state.playing ? { ...state, playing: false } : state
    case 'toggle':
      return playbackReducer(state, { type: state.playing ? 'pause' : 'play' })
    case 'next':
      return { ...state, playing: false, position: clamp(state.position + 1, state.total) }
    case 'prev':
      return { ...state, playing: false, position: clamp(state.position - 1, state.total) }
    case 'reset':
      return { ...state, playing: false, position: 0 }
    case 'end':
      return { ...state, playing: false, position: state.total }
    case 'seek':
      return { ...state, playing: false, position: clamp(action.position, state.total) }
    case 'tick': {
      if (!state.playing) return state
      const position = clamp(state.position + 1, state.total)
      return { ...state, position, playing: position < state.total }
    }
    case 'setSpeed':
      return { ...state, speed: action.speed }
  }
}
