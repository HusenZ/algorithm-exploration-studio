import { describe, expect, it } from 'vitest'

import { initialPlayback, type PlaybackAction, playbackReducer, type PlaybackState } from './playback'

function run(state: PlaybackState, ...actions: PlaybackAction[]): PlaybackState {
  return actions.reduce(playbackReducer, state)
}

const at = (position: number, total = 5, playing = false): PlaybackState => ({
  ...initialPlayback(total),
  position,
  playing,
})

describe('playbackReducer', () => {
  it('steps forward and backward within bounds', () => {
    expect(run(at(0), { type: 'next' }).position).toBe(1)
    expect(run(at(5), { type: 'next' }).position).toBe(5)
    expect(run(at(3), { type: 'prev' }).position).toBe(2)
    expect(run(at(0), { type: 'prev' }).position).toBe(0)
  })

  it('stepping pauses playback', () => {
    expect(run(at(2, 5, true), { type: 'next' })).toMatchObject({ position: 3, playing: false })
    expect(run(at(2, 5, true), { type: 'prev' })).toMatchObject({ position: 1, playing: false })
  })

  it('reset, end and seek jump and pause', () => {
    expect(run(at(3, 5, true), { type: 'reset' })).toMatchObject({ position: 0, playing: false })
    expect(run(at(1, 5, true), { type: 'end' })).toMatchObject({ position: 5, playing: false })
    expect(run(at(1), { type: 'seek', position: 4 }).position).toBe(4)
    expect(run(at(1), { type: 'seek', position: 99 }).position).toBe(5)
    expect(run(at(1), { type: 'seek', position: -3 }).position).toBe(0)
  })

  it('ticks advance only while playing and stop at the end', () => {
    expect(run(at(1), { type: 'tick' }).position).toBe(1)
    expect(run(at(3, 5, true), { type: 'tick' })).toMatchObject({ position: 4, playing: true })
    expect(run(at(4, 5, true), { type: 'tick' })).toMatchObject({ position: 5, playing: false })
  })

  it('play at the end restarts from the beginning', () => {
    expect(run(at(5), { type: 'play' })).toMatchObject({ position: 0, playing: true })
    expect(run(at(2), { type: 'play' })).toMatchObject({ position: 2, playing: true })
  })

  it('cannot play an empty trace', () => {
    expect(run(at(0, 0), { type: 'play' }).playing).toBe(false)
  })

  it('toggle switches between playing and paused', () => {
    const playing = run(at(0), { type: 'toggle' })
    expect(playing.playing).toBe(true)
    expect(run(playing, { type: 'toggle' }).playing).toBe(false)
  })

  it('loading a new trace rewinds but keeps the chosen speed', () => {
    const state = run(at(3, 5, true), { type: 'setSpeed', speed: 20 }, { type: 'load', total: 9 })
    expect(state).toEqual({ position: 0, total: 9, playing: false, speed: 20 })
  })
})
