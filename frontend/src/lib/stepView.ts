import type { EventType, Trace, TraceEvent, VariableValue } from '../api/types'

/**
 * What the visualizer and inspector show at one position of a trace.
 *
 * Everything here is derived from the current event (its type, indices and
 * variables) plus the replayed array. Nothing is invented: if the engine did
 * not record a variable, the corresponding marker is simply absent.
 */

export type BarRole = 'compare' | 'swap' | 'write' | 'select' | 'found' | 'final'

export interface Pointer {
  label: string
  index: number
}

export interface MergeBuffers {
  left: number[]
  right: number[]
  lo: number
  mid: number
  hi: number
  i: number | null
  j: number | null
  k: number | null
}

export interface StepView {
  position: number
  total: number
  event: TraceEvent | null
  state: number[]
  roles: (BarRole | null)[]
  dimmed: boolean[]
  settled: boolean[]
  range: { lo: number; hi: number; label: string } | null
  pointers: Pointer[]
  buffers: MergeBuffers | null
  target: number | null
  isSearch: boolean
  isFinal: boolean
}

const EVENT_ROLE: Partial<Record<EventType, BarRole>> = {
  compare: 'compare',
  swap: 'swap',
  write: 'write',
  select: 'select',
  found: 'found',
}

const SEARCHES = new Set(['linear_search', 'binary_search'])

function num(value: VariableValue | undefined): number | null {
  return typeof value === 'number' ? value : null
}

function list(value: VariableValue | undefined): number[] | null {
  return Array.isArray(value) ? value : null
}

export function buildStepView(trace: Trace, position: number, state: number[]): StepView {
  const n = state.length
  const total = trace.events.length
  const event = position > 0 ? (trace.events[position - 1] ?? null) : null
  const isSearch = SEARCHES.has(trace.algorithm)

  const roles: (BarRole | null)[] = Array.from({ length: n }, () => null)
  const dimmed: boolean[] = Array.from({ length: n }, () => false)
  const settled: boolean[] = Array.from({ length: n }, () => false)
  const pointers: Pointer[] = []
  let range: StepView['range'] = null
  let buffers: MergeBuffers | null = null

  const addPointer = (label: string, value: VariableValue | undefined) => {
    const index = num(value)
    if (index !== null && index >= 0 && index < n) pointers.push({ label, index })
  }

  if (event) {
    const vars = event.variables
    const role = EVENT_ROLE[event.event_type]
    if (role) for (const i of event.indices) roles[i] = role

    switch (trace.algorithm) {
      case 'bubble_sort': {
        const sortedFrom = num(vars.sorted_from)
        if (sortedFrom !== null) for (let i = sortedFrom; i < n; i++) settled[i] = true
        addPointer('j', vars.j)
        break
      }
      case 'insertion_sort': {
        const i = num(vars.i)
        if (i !== null) range = { lo: 0, hi: i, label: 'sorted prefix + key' }
        addPointer('i', vars.i)
        addPointer('j', vars.j)
        break
      }
      case 'merge_sort': {
        const lo = num(vars.lo)
        const mid = num(vars.mid)
        const hi = num(vars.hi)
        if (lo !== null && hi !== null) {
          range = { lo, hi, label: event.event_type === 'partition' ? 'split' : 'merge' }
        }
        const left = list(vars.left)
        const right = list(vars.right)
        if (left && right && lo !== null && mid !== null && hi !== null) {
          buffers = { left, right, lo, mid, hi, i: num(vars.i), j: num(vars.j), k: num(vars.k) }
        }
        addPointer('k', vars.k)
        break
      }
      case 'linear_search': {
        const i = num(vars.i)
        if (i !== null) for (let x = 0; x < Math.min(i, n); x++) dimmed[x] = true
        addPointer('i', vars.i)
        break
      }
      case 'binary_search': {
        const lo = num(vars.lo)
        const hi = num(vars.hi)
        if (lo !== null && hi !== null) {
          if (lo <= hi) {
            range = { lo, hi, label: 'search range' }
            for (let x = 0; x < n; x++) dimmed[x] = x < lo || x > hi
          } else {
            dimmed.fill(true)
          }
        }
        addPointer('lo', vars.lo)
        addPointer('mid', vars.mid)
        addPointer('hi', vars.hi)
        break
      }
    }

    if (event.event_type === 'not_found') dimmed.fill(true)
    if (event.event_type === 'complete') {
      for (const i of event.indices) roles[i] = isSearch ? 'found' : 'final'
      if (!isSearch) settled.fill(true)
    }
  }

  return {
    position,
    total,
    event,
    state,
    roles,
    dimmed,
    settled,
    range,
    pointers,
    buffers,
    target: trace.target,
    isSearch,
    isFinal: position === total,
  }
}
