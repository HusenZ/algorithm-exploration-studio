// Input presets. They only fill the input field; the backend still runs the algorithm.

export type PresetId = 'random' | 'sorted' | 'reversed' | 'duplicates' | 'empty'

export const PRESETS: { id: PresetId; label: string; hint: string }[] = [
  { id: 'random', label: 'Random', hint: 'Random values 1 to 99' },
  { id: 'sorted', label: 'Sorted', hint: 'Already in ascending order' },
  { id: 'reversed', label: 'Reversed', hint: 'Descending order: worst case for the simple sorts' },
  { id: 'duplicates', label: 'Duplicates', hint: 'Many repeated values' },
  { id: 'empty', label: 'Empty', hint: 'No elements at all' },
]

export const PRESET_SIZES = [5, 8, 12, 20, 30, 50] as const

type Rng = () => number

function randomInts(size: number, lo: number, hi: number, rng: Rng): number[] {
  return Array.from({ length: size }, () => lo + Math.floor(rng() * (hi - lo + 1)))
}

/**
 * @param ascendingOnly Algorithms that require sorted input (binary search) get a
 *   sorted "random" preset; the other presets are left as-is so the validation path
 *   stays reachable.
 */
export function generatePreset(id: PresetId, size: number, ascendingOnly = false, rng: Rng = Math.random): number[] {
  const byValue = (a: number, b: number) => a - b
  switch (id) {
    case 'random': {
      const values = randomInts(size, 1, 99, rng)
      return ascendingOnly ? values.sort(byValue) : values
    }
    case 'sorted':
      return randomInts(size, 1, 99, rng).sort(byValue)
    case 'reversed':
      return randomInts(size, 1, 99, rng).sort((a, b) => b - a)
    case 'duplicates': {
      const values = randomInts(size, 1, 4, rng)
      return ascendingOnly ? values.sort(byValue) : values
    }
    case 'empty':
      return []
  }
}
