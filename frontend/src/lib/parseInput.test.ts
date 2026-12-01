import { describe, expect, it } from 'vitest'

import { firstDescent, parseArray, parseTarget } from './parseInput'

const LIMITS = { max_length: 5, min_value: -999, max_value: 999 }

describe('parseArray', () => {
  it.each([
    ['5, 3, 8', [5, 3, 8]],
    ['5 3 8', [5, 3, 8]],
    ['  5,3,,8 ', [5, 3, 8]],
    ['[5, 3, 8]', [5, 3, 8]],
    ['-4, +2, 0', [-4, 2, 0]],
    ['7, 7, 7', [7, 7, 7]],
    ['-999 999', [-999, 999]],
  ])('parses %j', (text, expected) => {
    expect(parseArray(text, LIMITS)).toEqual({ ok: true, value: expected })
  })

  it.each(['', '   ', '[]', '[ ]'])('treats %j as a valid empty array', (text) => {
    expect(parseArray(text, LIMITS)).toEqual({ ok: true, value: [] })
  })

  it.each([
    ['1, two, 3', '"two" (item 2) is not a whole number'],
    ['1, 2.5', '"2.5" (item 2) is not a whole number'],
    ['1e3', '"1e3" (item 1) is not a whole number'],
    ['1, 1000', '1000 (item 2) is outside the allowed range -999 to 999'],
    ['-1000', '-1000 (item 1) is outside the allowed range -999 to 999'],
    ['1 2 3 4 5 6', '6 values entered; the maximum is 5'],
  ])('rejects %j', (text, error) => {
    expect(parseArray(text, LIMITS)).toEqual({ ok: false, error })
  })
})

describe('parseTarget', () => {
  it('parses an integer', () => {
    expect(parseTarget(' -12 ', LIMITS)).toEqual({ ok: true, value: -12 })
  })

  it.each([
    ['', 'Enter a target value to search for'],
    ['abc', '"abc" is not a whole number'],
    ['3.0', '"3.0" is not a whole number'],
    ['5000', 'Target 5000 is outside the allowed range -999 to 999'],
  ])('rejects %j', (text, error) => {
    expect(parseTarget(text, LIMITS)).toEqual({ ok: false, error })
  })
})

describe('firstDescent', () => {
  it('finds the first out-of-order pair', () => {
    expect(firstDescent([1, 3, 2, 0])).toBe(2)
  })

  it.each([[[]], [[4]], [[1, 1, 2, 2]]])('returns null for ascending %j', (values) => {
    expect(firstDescent(values)).toBeNull()
  })
})
