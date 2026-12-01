import type { Trace, TraceEvent } from '../api/types'

/** The trace is inconsistent with the state it is being applied to. */
export class ReplayError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ReplayError'
  }
}

function check(state: number[], index: number, expected: number, event: TraceEvent, action: string): void {
  if (index < 0 || index >= state.length) {
    throw new ReplayError(`step ${event.step_id}: cannot ${action}, index ${index} is out of range`)
  }
  if (state[index] !== expected) {
    throw new ReplayError(
      `step ${event.step_id}: cannot ${action}, a[${index}] is ${state[index]} but the trace expects ${expected}`,
    )
  }
}

/** Apply an event's mutations in place (step forward). */
export function applyEvent(state: number[], event: TraceEvent): void {
  for (const m of event.mutations) {
    check(state, m.index, m.old, event, 'apply')
    state[m.index] = m.new
  }
}

/** Undo an event's mutations in place (step backward). */
export function revertEvent(state: number[], event: TraceEvent): void {
  for (let k = event.mutations.length - 1; k >= 0; k--) {
    const m = event.mutations[k]!
    check(state, m.index, m.new, event, 'revert')
    state[m.index] = m.old
  }
}

/**
 * Rebuilds the array at any position of a trace.
 *
 * Position `p` means "after the first p events": 0 is the input and
 * `events.length` is the final state. The trace itself only stores deltas; this
 * class adds one checkpoint copy every `interval` positions, so a lookup applies
 * at most `interval - 1` events and memory stays O(n x steps / interval).
 *
 * Construction replays the whole trace once, so an inconsistent trace fails
 * here (with a ReplayError) instead of rendering wrong states later.
 */
export class TraceReplayer {
  readonly total: number
  readonly finalState: readonly number[]
  readonly foundIndex: number | null
  private readonly events: readonly TraceEvent[]
  private readonly interval: number
  private readonly checkpoints: number[][] = []

  constructor(initial: readonly number[], events: readonly TraceEvent[], interval = 32) {
    if (!Number.isInteger(interval) || interval < 1) {
      throw new RangeError(`checkpoint interval must be a positive integer, got ${interval}`)
    }
    this.events = events
    this.interval = interval
    this.total = events.length

    const state = [...initial]
    let found: number | null = null
    this.checkpoints.push([...state])
    events.forEach((event, k) => {
      if (event.step_id !== k) {
        throw new ReplayError(`event ${k} has step_id ${event.step_id}; steps must be contiguous from 0`)
      }
      applyEvent(state, event)
      if (event.event_type === 'found') found = event.indices[0] ?? null
      if ((k + 1) % interval === 0) this.checkpoints.push([...state])
    })
    this.finalState = state
    this.foundIndex = found
  }

  stateAt(position: number): number[] {
    if (!Number.isInteger(position) || position < 0 || position > this.total) {
      throw new RangeError(`position ${position} is outside 0..${this.total}`)
    }
    const checkpoint = Math.floor(position / this.interval)
    const state = [...this.checkpoints[checkpoint]!]
    for (let k = checkpoint * this.interval; k < position; k++) applyEvent(state, this.events[k]!)
    return state
  }

  get checkpointCount(): number {
    return this.checkpoints.length
  }
}

export interface Verification {
  ok: boolean
  message: string
}

/** Compare the locally replayed result with the result the server reported. */
export function verifyReplay(trace: Trace, replayer: TraceReplayer): Verification {
  const { finalState } = replayer
  const sameState =
    finalState.length === trace.final_state.length && finalState.every((v, i) => v === trace.final_state[i])
  if (!sameState) {
    return { ok: false, message: 'Replaying the events gives a different final array than the server reported.' }
  }
  if (replayer.foundIndex !== trace.found_index) {
    return {
      ok: false,
      message: `Replaying the events finds index ${replayer.foundIndex}, but the server reported ${trace.found_index}.`,
    }
  }
  const count = trace.events.length
  const subject = count === 1 ? 'Replaying the single event' : `Replaying all ${count} events`
  return { ok: true, message: `${subject} reproduces the server's result.` }
}
