import { describe, expect, it } from 'vitest'

import { fixtureTrace } from '../test/fixtures'
import { TraceReplayer } from './replay'
import { buildStepView } from './stepView'

function viewAt(name: Parameters<typeof fixtureTrace>[0], position: number) {
  const trace = fixtureTrace(name)
  const replayer = new TraceReplayer(trace.initial_state, trace.events)
  return { trace, view: buildStepView(trace, position, replayer.stateAt(position)) }
}

function positionOf(name: Parameters<typeof fixtureTrace>[0], predicate: (e: ReturnType<typeof fixtureTrace>['events'][number]) => boolean) {
  const trace = fixtureTrace(name)
  return trace.events.findIndex(predicate) + 1
}

describe('buildStepView', () => {
  it('shows the untouched input before the first event', () => {
    const { trace, view } = viewAt('bubble_basic', 0)
    expect(view.event).toBeNull()
    expect(view.state).toEqual(trace.initial_state)
    expect(view.roles.every((r) => r === null)).toBe(true)
    expect(view.isFinal).toBe(false)
  })

  it('highlights the compared pair and the settled suffix in bubble sort', () => {
    const position = positionOf('bubble_basic', (e) => e.event_type === 'compare' && e.variables.pass === 2)
    const { view } = viewAt('bubble_basic', position)
    expect(view.event?.event_type).toBe('compare')
    const highlighted = view.roles.flatMap((r, i) => (r === 'compare' ? [i] : []))
    expect(highlighted).toEqual(view.event?.indices)
    expect(view.settled).toEqual([false, false, false, false, true]) // pass 1 fixed the last slot
  })

  it('marks swapped positions with the swap role', () => {
    const position = positionOf('bubble_basic', (e) => e.event_type === 'swap')
    const { view } = viewAt('bubble_basic', position)
    expect(view.roles.slice(0, 2)).toEqual(['swap', 'swap'])
  })

  it('shades the live range and points at lo, mid, hi in binary search', () => {
    const position = positionOf('binary_found', (e) => e.event_type === 'compare')
    const { view } = viewAt('binary_found', position)
    expect(view.range).toEqual({ lo: 0, hi: 6, label: 'search range' })
    expect(view.pointers).toEqual([
      { label: 'lo', index: 0 },
      { label: 'mid', index: 3 },
      { label: 'hi', index: 6 },
    ])
    expect(view.target).toBe(9)
  })

  it('dims the discarded half once binary search narrows its range', () => {
    const position = positionOf('binary_found', (e) => e.event_type === 'partition' && e.variables.round === 2)
    const { view } = viewAt('binary_found', position)
    expect(view.range).toEqual({ lo: 4, hi: 6, label: 'search range' })
    expect(view.dimmed).toEqual([true, true, true, true, false, false, false])
  })

  it('dims everything when a search ends without a match', () => {
    const position = positionOf('binary_missing', (e) => e.event_type === 'not_found')
    const { view } = viewAt('binary_missing', position)
    expect(view.dimmed.every(Boolean)).toBe(true)
  })

  it('exposes merge buffers and pointers while merging', () => {
    const position = positionOf('merge_mixed', (e) => e.event_type === 'compare')
    const { view } = viewAt('merge_mixed', position)
    expect(view.buffers).toMatchObject({ left: [5], right: [2], lo: 0, mid: 0, hi: 1, i: 0, j: 0, k: 0 })
    expect(view.range?.label).toBe('merge')
  })

  it('marks every element final at the end of a sort', () => {
    const trace = fixtureTrace('merge_mixed')
    const { view } = viewAt('merge_mixed', trace.events.length)
    expect(view.isFinal).toBe(true)
    expect(view.state).toEqual([1, 2, 2, 3, 4, 5, 6, 7])
    expect(view.roles.every((r) => r === 'final')).toBe(true)
    expect(view.settled.every(Boolean)).toBe(true)
  })

  it('marks only the found index at the end of a successful search', () => {
    const trace = fixtureTrace('linear_found')
    const { view } = viewAt('linear_found', trace.events.length)
    expect(view.roles).toEqual([null, 'found', null, null])
  })

  it('handles an empty array', () => {
    const { view } = viewAt('bubble_empty', 1)
    expect(view.state).toEqual([])
    expect(view.isFinal).toBe(true)
  })
})
