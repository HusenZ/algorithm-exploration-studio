import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Trace } from '../../api/types'
import { algorithmInfo, fixtureTrace } from '../../test/fixtures'
import { TracePlayer } from './TracePlayer'

// Integration tests: the real replayer, playback hook and components, driven by
// traces the backend engine actually produced (see src/test/fixtures.ts).

function renderPlayer(trace: Trace) {
  render(<TracePlayer trace={trace} algorithm={algorithmInfo(trace.algorithm)} />)
}

const description = () => screen.getByTestId('step-description')
const inspector = () => screen.getByRole('complementary', { name: 'Decision inspector' })
const stepCounter = () => screen.getByText(/^Step/, { selector: 'p' })

afterEach(() => {
  vi.useRealTimers()
})

describe('TracePlayer', () => {
  it('starts at the input, before any event, and verifies the replay', () => {
    const trace = fixtureTrace('bubble_basic')
    renderPlayer(trace)
    expect(stepCounter()).toHaveTextContent(`Step 0 of ${trace.events.length}`)
    expect(description()).toHaveTextContent('This is the input as submitted')
    expect(screen.getByText('Replay verified')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Array of 5 values: 5, 1, 4, 2, 8' })).toBeInTheDocument()
  })

  it('steps forward and backward through the recorded events', async () => {
    const user = userEvent.setup()
    const trace = fixtureTrace('bubble_basic')
    renderPlayer(trace)

    await user.click(screen.getByRole('button', { name: 'Next step' }))
    expect(description()).toHaveTextContent(trace.events[0]!.description)
    expect(within(inspector()).getByText('Compare')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next step' }))
    expect(description()).toHaveTextContent(trace.events[1]!.description)
    // The swap is applied: the array now starts 1, 5.
    expect(screen.getByRole('img', { name: /^Array of 5 values: 1, 5, 4, 2, 8$/ })).toBeInTheDocument()
    expect(within(inspector()).getByRole('region', { name: 'State changes' })).toHaveTextContent('a[0]: 5 → 1')

    await user.click(screen.getByRole('button', { name: 'Previous step' }))
    expect(description()).toHaveTextContent(trace.events[0]!.description)
    expect(screen.getByRole('img', { name: /^Array of 5 values: 5, 1, 4, 2, 8$/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(stepCounter()).toHaveTextContent('Step 0 of')
  })

  it('shows variables and counters recorded with the event', async () => {
    const user = userEvent.setup()
    renderPlayer(fixtureTrace('bubble_basic'))
    await user.click(screen.getByRole('button', { name: 'Next step' }))
    const variables = within(inspector()).getByRole('region', { name: 'Variables' })
    expect(variables).toHaveTextContent('pass1')
    expect(variables).toHaveTextContent('j0')
    expect(within(inspector()).getByRole('region', { name: 'Operation counters' })).toHaveTextContent('Comparisons1')
  })

  it('jumps to the end and shows the replayed result', async () => {
    const user = userEvent.setup()
    const trace = fixtureTrace('merge_mixed')
    renderPlayer(trace)
    await user.click(screen.getByRole('button', { name: 'Jump to end' }))
    expect(description()).toHaveTextContent(trace.events.at(-1)!.description)
    const result = within(inspector()).getByRole('region', { name: 'Result' })
    expect(result).toHaveTextContent('[1, 2, 2, 3, 4, 5, 6, 7]')
    expect(result).toHaveTextContent("reproduces the server's result")
  })

  it('plays automatically at the chosen speed and stops at the end', () => {
    vi.useFakeTimers()
    const trace = fixtureTrace('linear_found') // 4 events
    renderPlayer(trace)

    fireEvent.change(screen.getByRole('combobox', { name: 'Playback speed' }), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(200)) // 10 steps/s -> 2 steps
    expect(stepCounter()).toHaveTextContent('Step 2 of 4')

    act(() => vi.advanceTimersByTime(1000))
    expect(stepCounter()).toHaveTextContent('Step 4 of 4')
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    expect(within(inspector()).getByRole('region', { name: 'Result' })).toHaveTextContent('Target 3 found at index 1.')
  })

  it('pausing stops the timer', () => {
    vi.useFakeTimers()
    renderPlayer(fixtureTrace('merge_mixed'))
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    act(() => vi.advanceTimersByTime(600)) // default 5 steps/s -> 3 steps
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    act(() => vi.advanceTimersByTime(5000))
    expect(stepCounter()).toHaveTextContent('Step 3 of')
  })

  it('supports keyboard shortcuts', () => {
    const trace = fixtureTrace('binary_found')
    renderPlayer(trace)
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(stepCounter()).toHaveTextContent('Step 2 of')
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(stepCounter()).toHaveTextContent('Step 1 of')
    fireEvent.keyDown(window, { key: 'End' })
    expect(stepCounter()).toHaveTextContent(`Step ${trace.events.length} of`)
    fireEvent.keyDown(window, { key: 'Home' })
    expect(stepCounter()).toHaveTextContent('Step 0 of')
  })

  it('seeks with the timeline slider', () => {
    const trace = fixtureTrace('insertion_reversed')
    renderPlayer(trace)
    fireEvent.change(screen.getByRole('slider', { name: 'Timeline position' }), { target: { value: '5' } })
    expect(stepCounter()).toHaveTextContent('Step 5 of')
    expect(description()).toHaveTextContent(trace.events[4]!.description)
  })

  it('shows binary search pointers and the target line', async () => {
    const user = userEvent.setup()
    const trace = fixtureTrace('binary_found')
    renderPlayer(trace)
    const firstCompare = trace.events.findIndex((e) => e.event_type === 'compare') + 1
    for (let k = 0; k < firstCompare; k++) await user.click(screen.getByRole('button', { name: 'Next step' }))
    const chart = screen.getByRole('img', { name: /^Array of 7 values/ })
    expect(chart).toHaveTextContent('target = 9')
    expect(chart).toHaveTextContent('↑ lo')
    expect(chart).toHaveTextContent('↑ mid')
    expect(chart).toHaveTextContent('search range a[0..6]')
  })

  it('shows merge buffers while merge sort merges', async () => {
    const user = userEvent.setup()
    const trace = fixtureTrace('merge_mixed')
    renderPlayer(trace)
    const firstCompare = trace.events.findIndex((e) => e.event_type === 'compare') + 1
    for (let k = 0; k < firstCompare; k++) await user.click(screen.getByRole('button', { name: 'Next step' }))
    const buffers = screen.getByRole('region', { name: 'Merge buffers' })
    expect(buffers).toHaveTextContent('left = a[0..0]')
    expect(buffers).toHaveTextContent('right = a[1..1]')
  })

  it('reports a search that finds nothing', async () => {
    const user = userEvent.setup()
    renderPlayer(fixtureTrace('binary_missing'))
    await user.click(screen.getByRole('button', { name: 'Jump to end' }))
    expect(within(inspector()).getByRole('region', { name: 'Result' })).toHaveTextContent('Target 4 is not in the array.')
  })

  it('handles an empty input', () => {
    renderPlayer(fixtureTrace('bubble_empty'))
    expect(screen.getByRole('img', { name: 'Empty array' })).toBeInTheDocument()
    expect(stepCounter()).toHaveTextContent('Step 0 of 1')
  })

  it('refuses to render a corrupted trace', () => {
    const trace = fixtureTrace('bubble_basic')
    trace.events.find((e) => e.event_type === 'swap')!.mutations[0]!.old = 42
    renderPlayer(trace)
    expect(screen.getByRole('alert')).toHaveTextContent('This trace could not be replayed')
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument()
  })
})
