import { describe, expect, it } from 'vitest'

import { FIXTURE_NAMES, fixtureTrace } from '../test/fixtures'
import { applyEvent, ReplayError, revertEvent, TraceReplayer, verifyReplay } from './replay'

/** Reference implementation: apply events one by one from the start. */
function naiveStateAt(initial: number[], trace: ReturnType<typeof fixtureTrace>, position: number): number[] {
  const state = [...initial]
  for (const event of trace.events.slice(0, position)) applyEvent(state, event)
  return state
}

describe('TraceReplayer', () => {
  it.each(FIXTURE_NAMES)('reproduces the server result for %s', (name) => {
    const trace = fixtureTrace(name)
    const replayer = new TraceReplayer(trace.initial_state, trace.events)
    expect(replayer.finalState).toEqual(trace.final_state)
    expect(replayer.foundIndex).toBe(trace.found_index)
    expect(verifyReplay(trace, replayer).ok).toBe(true)
  })

  it.each([1, 2, 3, 7, 32])('matches a naive replay at every position (checkpoint interval %i)', (interval) => {
    for (const name of FIXTURE_NAMES) {
      const trace = fixtureTrace(name)
      const replayer = new TraceReplayer(trace.initial_state, trace.events, interval)
      for (let p = 0; p <= trace.events.length; p++) {
        expect(replayer.stateAt(p)).toEqual(naiveStateAt(trace.initial_state, trace, p))
      }
    }
  })

  it('stores sparse checkpoints instead of one snapshot per step', () => {
    const trace = fixtureTrace('merge_mixed')
    const replayer = new TraceReplayer(trace.initial_state, trace.events, 8)
    expect(replayer.checkpointCount).toBe(Math.floor(trace.events.length / 8) + 1)
    expect(replayer.checkpointCount).toBeLessThan(trace.events.length / 4)
  })

  it('returns copies that callers cannot use to corrupt later lookups', () => {
    const trace = fixtureTrace('bubble_basic')
    const replayer = new TraceReplayer(trace.initial_state, trace.events)
    replayer.stateAt(0)[0] = 999
    expect(replayer.stateAt(0)).toEqual(trace.initial_state)
  })

  it('rejects positions outside the trace', () => {
    const trace = fixtureTrace('bubble_basic')
    const replayer = new TraceReplayer(trace.initial_state, trace.events)
    expect(() => replayer.stateAt(-1)).toThrow(RangeError)
    expect(() => replayer.stateAt(trace.events.length + 1)).toThrow(RangeError)
    expect(() => replayer.stateAt(1.5)).toThrow(RangeError)
  })

  it('detects a corrupted mutation', () => {
    const trace = fixtureTrace('insertion_reversed')
    const write = trace.events.find((e) => e.event_type === 'write')!
    write.mutations[0]!.old += 1
    expect(() => new TraceReplayer(trace.initial_state, trace.events)).toThrow(ReplayError)
  })

  it('detects missing or reordered events', () => {
    const trace = fixtureTrace('linear_found')
    trace.events.splice(1, 1)
    expect(() => new TraceReplayer(trace.initial_state, trace.events)).toThrow(/steps must be contiguous/)
  })

  it('flags a server result that does not match the events', () => {
    const trace = fixtureTrace('bubble_basic')
    const replayer = new TraceReplayer(trace.initial_state, trace.events)
    const tampered = { ...trace, final_state: [...trace.final_state].reverse() }
    expect(verifyReplay(tampered, replayer)).toMatchObject({ ok: false })
  })
})

describe('applyEvent / revertEvent', () => {
  it('step backward exactly undoes step forward for every event', () => {
    for (const name of FIXTURE_NAMES) {
      const trace = fixtureTrace(name)
      const state = [...trace.initial_state]
      const history = [[...state]]
      for (const event of trace.events) {
        applyEvent(state, event)
        history.push([...state])
      }
      for (let k = trace.events.length - 1; k >= 0; k--) {
        revertEvent(state, trace.events[k]!)
        expect(state).toEqual(history[k])
      }
    }
  })
})
