import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { initialPlayback, type PlaybackState } from '../../hooks/playback'
import { PlaybackControls } from './PlaybackControls'

function setup(overrides: Partial<PlaybackState> = {}) {
  const dispatch = vi.fn()
  const state = { ...initialPlayback(10), ...overrides }
  render(<PlaybackControls state={state} dispatch={dispatch} />)
  return { dispatch, user: userEvent.setup() }
}

describe('PlaybackControls', () => {
  it('disables backward controls at the start', () => {
    setup({ position: 0 })
    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous step' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next step' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Jump to end' })).toBeEnabled()
  })

  it('disables forward controls at the end', () => {
    setup({ position: 10 })
    expect(screen.getByRole('button', { name: 'Next step' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Jump to end' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous step' })).toBeEnabled()
  })

  it.each([
    ['Reset', 'reset'],
    ['Previous step', 'prev'],
    ['Play', 'toggle'],
    ['Next step', 'next'],
    ['Jump to end', 'end'],
  ])('%s dispatches %s', async (name, type) => {
    const { dispatch, user } = setup({ position: 4 })
    await user.click(screen.getByRole('button', { name }))
    expect(dispatch).toHaveBeenCalledWith({ type })
  })

  it('shows Pause while playing', () => {
    setup({ position: 4, playing: true })
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument()
  })

  it('changes speed', async () => {
    const { dispatch, user } = setup()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Playback speed' }), '20')
    expect(dispatch).toHaveBeenCalledWith({ type: 'setSpeed', speed: 20 })
  })

  it('cannot play an empty trace', () => {
    setup({ total: 0, position: 0 })
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
  })

  it('shows the current position', () => {
    setup({ position: 3 })
    expect(screen.getByText(/Step/)).toHaveTextContent('Step 3 of 10')
  })
})
