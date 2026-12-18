import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import * as parserService from '../src/services/parser.service.ts'
import type { IParseResult } from '../src/services/parser.service.ts'

const lines = (name: string): string[] => readFileSync(`test/fixtures/lines/${name}.txt`, 'utf8').split('\n')

describe('parse', () => {
  it('reads the top of the table with ocr noise', () => {
    const result: IParseResult = parserService.parse(lines('table-top'))
    expect(result.metrics.elapsedTime).toEqual({ warmup: 0, training: 1860, cooldown: 10, total: 1870 })
    expect(result.metrics.distanceKm).toEqual({ warmup: 0, training: 3.89, cooldown: 0, total: 3.9 })
    expect(result.metrics.calories).toEqual({ warmup: 0, training: 434, cooldown: 1, total: 435 })
    expect(result.metrics.avgWatt).toEqual({ warmup: 0, training: 114, cooldown: 22, total: 113 })
    expect(result.metrics.avgPace).toEqual({ warmup: 0, training: 478, cooldown: 1004, total: 479 })
    expect(result.metrics.avgSpeed).toEqual({ warmup: 0, training: 7.5, cooldown: 3.6, total: 7.5 })
    expect(result.metrics.avgMets).toEqual({ warmup: 0, training: 4.99, cooldown: 1.78, total: 4.97 })
    expect(result.flags).toEqual([])
  })

  it('reads dashes as null and restores lost decimal points', () => {
    const result: IParseResult = parserService.parse(lines('table-middle'))
    expect(result.metrics.avgHr).toEqual({ warmup: null, training: 137, cooldown: 141, total: 137 })
    expect(result.metrics.avgResistance).toEqual({ warmup: 0, training: 18, cooldown: 1, total: 18 })
    expect(result.metrics.peakSpeed).toEqual({ warmup: 0, training: 13.1, cooldown: 5.4, total: 13.1 })
  })

  it('reads the bottom and ignores the lap block', () => {
    const result: IParseResult = parserService.parse(lines('table-bottom'))
    expect(result.metrics.peakWatt?.total).toBe(246)
    expect(result.metrics.peakMets).toEqual({ warmup: 0, training: 9.6, cooldown: 2.32, total: 9.6 })
    expect(result.metrics.peakRpm).toEqual({ warmup: 0, training: 77, cooldown: 40, total: 77 })
    expect(result.metrics.peakHr).toEqual({ warmup: null, training: 144, cooldown: 141, total: 144 })
    expect(result.metrics.peakResistance?.total).toBe(23)
    expect(Object.keys(result.metrics)).toHaveLength(5)
  })

  it('pairs the summary tiles with their values', () => {
    const result: IParseResult = parserService.parse(lines('summary'))
    expect(result.metrics.elapsedTime?.total).toBe(1870)
    expect(result.metrics.distanceKm?.total).toBe(3.9)
    expect(result.metrics.calories?.total).toBe(435)
    expect(result.metrics.avgWatt?.total).toBe(113)
    expect(result.metrics.avgWatt?.training).toBeNull()
    expect(result.flags).toEqual([])
  })

  it('takes the rightmost value as total when columns are missing', () => {
    const result: IParseResult = parserService.parse(['Spitzenwatt 38 246'])
    expect(result.metrics.peakWatt).toEqual({ warmup: null, training: null, cooldown: null, total: 246 })
    expect(result.flags).toEqual([{ metric: 'peakWatt', msg: 'Spalten unklar' }])
  })

  it('ignores lines without a known label', () => {
    expect(parserService.parse(['Hallo Welt 12 13', 'RUNDEN INSGESAMT 9']).metrics).toEqual({})
  })
})

describe('levenshtein', () => {
  it('counts edits', () => {
    expect(parserService.levenshtein('kitten', 'sitting')).toBe(3)
    expect(parserService.levenshtein('', 'abc')).toBe(3)
  })
})
