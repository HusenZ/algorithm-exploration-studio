import type { InputLimits } from '../api/types'

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

const INTEGER = /^[+-]?\d+$/

function checkRange(value: number, limits: InputLimits, what: string): string | null {
  if (value < limits.min_value || value > limits.max_value) {
    return `${what} is outside the allowed range ${limits.min_value} to ${limits.max_value}`
  }
  return null
}

/**
 * Parse "5, 3, 8", "5 3 8" or "[5, 3, 8]" into integers.
 * An empty field is a valid empty array: every algorithm handles it.
 */
export function parseArray(text: string, limits: InputLimits): ParseResult<number[]> {
  let body = text.trim()
  if (body.startsWith('[') && body.endsWith(']')) body = body.slice(1, -1).trim()
  if (body === '') return { ok: true, value: [] }

  const tokens = body.split(/[\s,]+/).filter(Boolean)
  if (tokens.length > limits.max_length) {
    return { ok: false, error: `${tokens.length} values entered; the maximum is ${limits.max_length}` }
  }

  const values: number[] = []
  for (const [k, token] of tokens.entries()) {
    if (!INTEGER.test(token)) {
      return { ok: false, error: `"${token}" (item ${k + 1}) is not a whole number` }
    }
    const value = Number(token)
    const rangeError = checkRange(value, limits, `${value} (item ${k + 1})`)
    if (rangeError) return { ok: false, error: rangeError }
    values.push(value)
  }
  return { ok: true, value: values }
}

export function parseTarget(text: string, limits: InputLimits): ParseResult<number> {
  const token = text.trim()
  if (token === '') return { ok: false, error: 'Enter a target value to search for' }
  if (!INTEGER.test(token)) return { ok: false, error: `"${token}" is not a whole number` }
  const value = Number(token)
  const rangeError = checkRange(value, limits, `Target ${value}`)
  return rangeError ? { ok: false, error: rangeError } : { ok: true, value }
}

/** Index i of the first pair with values[i - 1] > values[i], or null if ascending. */
export function firstDescent(values: readonly number[]): number | null {
  for (let i = 1; i < values.length; i++) {
    if (values[i - 1]! > values[i]!) return i
  }
  return null
}

export function formatArray(values: readonly number[]): string {
  return values.join(', ')
}
