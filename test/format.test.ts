import { describe, it, expect } from 'vitest'
import * as formatService from '../src/services/format.service.ts'

describe('parseValue', () => {
  it('parses times to seconds', () => {
    expect(formatService.parseValue('31:10', true)).toBe(1870)
    expect(formatService.parseValue('1:02:03', true)).toBe(3723)
  })

  it('parses decimals with comma or dot', () => {
    expect(formatService.parseValue('3,90', false)).toBe(3.9)
    expect(formatService.parseValue('3.90', false)).toBe(3.9)
    expect(formatService.parseValue(' 113 ', false)).toBe(113)
  })

  it('treats dashes and empty as null', () => {
    expect(formatService.parseValue('–', false)).toBeNull()
    expect(formatService.parseValue('-', true)).toBeNull()
    expect(formatService.parseValue('', false)).toBeNull()
  })

  it('returns NaN for garbage', () => {
    expect(formatService.parseValue('abc', false)).toBeNaN()
    expect(formatService.parseValue('31:1', true)).toBeNaN()
    expect(formatService.parseValue('31', true)).toBeNaN()
  })
})

describe('formatValue', () => {
  it('formats times', () => {
    expect(formatService.formatValue(1870, true)).toBe('31:10')
    expect(formatService.formatValue(3723, true)).toBe('1:02:03')
    expect(formatService.formatValue(5, true)).toBe('0:05')
  })

  it('formats numbers german style', () => {
    expect(formatService.formatValue(3.9, false)).toBe('3,9')
    expect(formatService.formatValue(null, false)).toBe('–')
    expect(formatService.toInput(null, false)).toBe('')
  })

  it('round-trips through parseValue', () => {
    expect(formatService.parseValue(formatService.formatValue(4.97, false), false)).toBe(4.97)
    expect(formatService.parseValue(formatService.formatValue(3723, true), true)).toBe(3723)
  })
})

describe('dates', () => {
  it('formats local dates', () => {
    const iso: string = new Date(2026, 11, 9, 7, 5).toISOString()
    expect(formatService.formatDate(iso)).toBe('09.12.2026 07:05')
    expect(formatService.toLocalInput(iso)).toBe('2026-12-09T07:05')
  })
})
