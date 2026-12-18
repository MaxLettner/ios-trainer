import { describe, it, expect } from 'vitest'
import { toCsv } from '../src/services/csv.service.ts'
import type IWorkout from '../src/models/workout.model.ts'

const workout: IWorkout = {
  id: 'a',
  date: '2026-12-09T18:30:00.000Z',
  metrics: {
    elapsedTime: { warmup: 0, training: 1860, cooldown: 10, total: 1870 },
    distanceKm: { warmup: 0, training: 3.89, cooldown: 0, total: 3.9 },
    avgHr: { warmup: null, training: 137, cooldown: 141, total: 137 }
  },
  photoIds: [],
  createdAt: ''
}

describe('toCsv', () => {
  const lines: string[] = toCsv([workout]).trimEnd().split('\n')
  const header: string[] = lines[0].split(';')
  const row: string[] = lines[1].split(';')
  const cell = (name: string): string => row[header.indexOf(name)]

  it('writes a header with every metric and column in METRICS order', () => {
    expect(header).toHaveLength(1 + 16 * 4)
    expect(header.slice(0, 3)).toEqual(['date', 'elapsedTime_warmup', 'elapsedTime_training'])
    expect(header.at(-1)).toBe('peakResistance_total')
  })

  it('writes seconds, dot decimals, iso dates and empty cells for null', () => {
    expect(row).toHaveLength(header.length)
    expect(cell('date')).toBe('2026-12-09T18:30:00.000Z')
    expect(cell('elapsedTime_total')).toBe('1870')
    expect(cell('distanceKm_training')).toBe('3.89')
    expect(cell('avgHr_warmup')).toBe('')
    expect(cell('avgWatt_total')).toBe('')
  })
})
