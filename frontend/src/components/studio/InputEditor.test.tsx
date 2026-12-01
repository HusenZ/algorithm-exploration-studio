import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '../../api/client'
import type { AlgorithmId } from '../../api/types'
import { algorithmInfo, fixtureCatalog } from '../../test/fixtures'
import { InputEditor } from './InputEditor'

const limits = fixtureCatalog().limits

function setup(id: AlgorithmId, props: { array?: string; target?: string; serverError?: ApiError } = {}) {
  const onRun = vi.fn()
  const algorithm = algorithmInfo(id)
  render(
    <InputEditor
      algorithm={algorithm}
      limits={limits}
      running={false}
      serverError={props.serverError ?? null}
      onRun={onRun}
      initialArray={props.array ?? '5, 1, 4'}
      initialTarget={props.target ?? '4'}
    />,
  )
  return { onRun, user: userEvent.setup(), runButton: () => screen.getByRole('button', { name: `Run ${algorithm.name}` }) }
}

const arrayField = () => screen.getByRole('textbox', { name: 'Array' })

describe('InputEditor', () => {
  it('runs a sort with the parsed array and no target', async () => {
    const { onRun, user, runButton } = setup('bubble_sort')
    expect(screen.queryByRole('textbox', { name: 'Target' })).not.toBeInTheDocument()
    await user.click(runButton())
    expect(onRun).toHaveBeenCalledWith({ algorithm: 'bubble_sort', input: [5, 1, 4] })
  })

  it('blocks invalid values with an explanation', async () => {
    const { onRun, user, runButton } = setup('merge_sort')
    await user.clear(arrayField())
    await user.type(arrayField(), '3, x, 2')
    expect(screen.getByRole('alert')).toHaveTextContent('"x" (item 2) is not a whole number')
    expect(arrayField()).toHaveAttribute('aria-invalid', 'true')
    expect(runButton()).toBeDisabled()
    expect(onRun).not.toHaveBeenCalled()
  })

  it('rejects values outside the backend limits', async () => {
    const { user, runButton } = setup('insertion_sort')
    await user.clear(arrayField())
    await user.type(arrayField(), '1, 1000')
    expect(screen.getByRole('alert')).toHaveTextContent('outside the allowed range -999 to 999')
    expect(runButton()).toBeDisabled()
  })

  it('accepts an empty array', async () => {
    const { onRun, user, runButton } = setup('insertion_sort')
    await user.clear(arrayField())
    expect(screen.getByText('Empty array: the algorithm will finish immediately.')).toBeInTheDocument()
    await user.click(runButton())
    expect(onRun).toHaveBeenCalledWith({ algorithm: 'insertion_sort', input: [] })
  })

  it('requires a target for searches', async () => {
    const { onRun, user, runButton } = setup('linear_search', { target: '' })
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a target value to search for')
    expect(runButton()).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Target' }), '4')
    await user.click(runButton())
    expect(onRun).toHaveBeenCalledWith({ algorithm: 'linear_search', input: [5, 1, 4], target: 4 })
  })

  it('explains why binary search cannot run on unsorted input and offers to sort it', async () => {
    const { onRun, user, runButton } = setup('binary_search', { array: '5, 1, 4', target: '4' })
    expect(screen.getByRole('status')).toHaveTextContent('Binary Search needs ascending input, but a[0]=5 > a[1]=1.')
    expect(runButton()).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Sort input' }))
    expect(arrayField()).toHaveValue('1, 4, 5')
    await user.click(runButton())
    expect(onRun).toHaveBeenCalledWith({ algorithm: 'binary_search', input: [1, 4, 5], target: 4 })
  })

  it('shows a backend validation error next to the field it names', () => {
    setup('linear_search', { serverError: new ApiError(422, 'invalid_input', 'Target 4 is not allowed here', 'target') })
    expect(screen.getByRole('alert')).toHaveTextContent('Target 4 is not allowed here')
  })

  it('shows other backend errors above the run button', () => {
    setup('bubble_sort', { serverError: new ApiError(0, 'network_error', 'Cannot reach the backend.') })
    expect(screen.getByRole('alert')).toHaveTextContent('The run failed')
  })

  it('fills the input from presets', async () => {
    const { user } = setup('bubble_sort')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Preset size' }), '8')
    await user.click(screen.getByRole('button', { name: 'Reversed' }))
    const values = String((arrayField() as HTMLTextAreaElement).value).split(', ').map(Number)
    expect(values).toHaveLength(8)
    expect(values).toEqual([...values].sort((a, b) => b - a))

    await user.click(screen.getByRole('button', { name: 'Empty' }))
    expect(arrayField()).toHaveValue('')
  })

  it('gives binary search a sorted random preset', async () => {
    const { user } = setup('binary_search')
    await user.click(screen.getByRole('button', { name: 'Random' }))
    const values = String((arrayField() as HTMLTextAreaElement).value).split(', ').map(Number)
    expect(values).toEqual([...values].sort((a, b) => a - b))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
