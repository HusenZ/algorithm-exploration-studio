// Real engine output, exported by backend/scripts/export_fixtures.py.
// A backend test fails if this data drifts from what the engine produces.
import type { AlgorithmCatalog, AlgorithmId, AlgorithmInfo, Trace } from '../api/types'
import raw from './fixtures/engine-output.json'

export type FixtureName =
  | 'bubble_basic'
  | 'bubble_empty'
  | 'insertion_reversed'
  | 'merge_mixed'
  | 'linear_found'
  | 'linear_missing'
  | 'binary_found'
  | 'binary_missing'

const data = raw as unknown as { catalog: AlgorithmCatalog; traces: Record<FixtureName, Trace> }

export const FIXTURE_NAMES = Object.keys(data.traces) as FixtureName[]

/** A deep copy, so tests can modify it freely. */
export function fixtureTrace(name: FixtureName): Trace {
  return structuredClone(data.traces[name])
}

export function fixtureCatalog(): AlgorithmCatalog {
  return structuredClone(data.catalog)
}

export function algorithmInfo(id: AlgorithmId): AlgorithmInfo {
  const info = data.catalog.algorithms.find((a) => a.id === id)
  if (!info) throw new Error(`no catalog entry for ${id}`)
  return structuredClone(info)
}
