import type { VariableValue } from '../api/types'

export function formatValue(value: VariableValue): string {
  if (value === null) return 'none'
  if (Array.isArray(value)) return `[${value.join(', ')}]`
  return String(value)
}

/** "[5, 3, 8, …] (20)" style preview for tables. */
export function previewArray(values: readonly number[], max = 10): string {
  if (values.length === 0) return '[]'
  const head = values.slice(0, max).join(', ')
  return values.length > max ? `[${head}, …] (${values.length})` : `[${head}]`
}

export function formatTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return `${count} ${count === 1 ? word : pluralWord}`
}
