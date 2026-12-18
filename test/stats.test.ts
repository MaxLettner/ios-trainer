import { describe, it, expect } from 'vitest'
import * as statsService from '../src/services/stats.service.ts'

describe('rollingAverage', () => {
  it('averages the last five values', () => {
    expect(statsService.rollingAverage([10, 20, 30, 40, 50, 60])).toEqual([10, 15, 20, 25, 30, 40])
  })

  it('skips nulls and keeps null only for an empty window', () => {
    expect(statsService.rollingAverage([null, 100, null, 110], 2)).toEqual([null, 100, 100, 110])
    expect(statsService.rollingAverage([null, null], 5)).toEqual([null, null])
  })

  it('rounds to one decimal', () => {
    expect(statsService.rollingAverage([1, 2, 2])).toEqual([1, 1.5, 1.7])
  })
})

describe('rangeStart', () => {
  const now: Date = new Date(2026, 11, 18, 12)

  it('goes back by week, month and three months', () => {
    expect(statsService.rangeStart('week', now)).toEqual(new Date(2026, 11, 11, 12))
    expect(statsService.rangeStart('month', now)).toEqual(new Date(2026, 10, 18, 12))
    expect(statsService.rangeStart('quarter', now)).toEqual(new Date(2026, 8, 18, 12))
    expect(statsService.rangeStart('all', now)).toBeNull()
  })
})
