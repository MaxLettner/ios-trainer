import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import * as mergeService from '../src/services/merge.service.ts'
import { parse } from '../src/services/parser.service.ts'
import type { IParseResult } from '../src/services/parser.service.ts'
import type { ICols, MetricKey } from '../src/models/workout.model.ts'
import type IFlag from '../src/models/flag.model.ts'

type Metrics = Partial<Record<MetricKey, ICols>>

const cols = (warmup: number|null, training: number|null, cooldown: number|null, total: number|null): ICols => ({ warmup, training, cooldown, total })
const lines = (name: string): string[] => readFileSync(`test/fixtures/lines/${name}.txt`, 'utf8').split('\n')
const msgs = (flags: IFlag[], key: MetricKey): string[] => flags.filter((f: IFlag) => f.metric === key).map((f: IFlag) => f.msg)

// the 2026-12-09 workout, all values correct
const GOOD: Metrics = {
  elapsedTime: cols(0, 1860, 10, 1870),
  distanceKm: cols(0, 3.89, 0, 3.9),
  calories: cols(0, 434, 1, 435),
  avgWatt: cols(0, 114, 22, 113),
  avgPace: cols(0, 478, 1004, 479),
  avgSpeed: cols(0, 7.5, 3.6, 7.5),
  avgMets: cols(0, 4.99, 1.78, 4.97),
  avgRpm: cols(0, 42, 27, 42),
  avgHr: cols(null, 137, 141, 137),
  avgResistance: cols(0, 18, 1, 18),
  peakSpeed: cols(0, 13.1, 5.4, 13.1),
  peakWatt: cols(0, 246, 38, 246),
  peakMets: cols(0, 9.6, 2.32, 9.6),
  peakRpm: cols(0, 77, 40, 77),
  peakHr: cols(null, 144, 141, 144),
  peakResistance: cols(0, 23, 1, 23)
}

const withValue = (key: MetricKey, col: keyof ICols, value: number|null): Metrics => ({ ...GOOD, [key]: { ...GOOD[key]!, [col]: value } })

describe('merge', () => {
  it('combines summary and table photos into one complete workout', () => {
    const results: IParseResult[] = ['summary', 'table-top', 'table-middle', 'table-bottom'].map((name: string) => parse(lines(name)))
    const merged: IParseResult = mergeService.merge(results)
    expect(merged.metrics).toEqual(GOOD)
    expect(merged.flags).toEqual([])
    expect(mergeService.check(merged.metrics)).toEqual([])
  })

  it('keeps the first value and flags conflicts', () => {
    const merged: IParseResult = mergeService.merge([
      { metrics: { avgWatt: cols(0, 114, 22, 113) }, flags: [] },
      { metrics: { avgWatt: cols(0, 114, 22, 118) }, flags: [] }
    ])
    expect(merged.metrics.avgWatt?.total).toBe(113)
    expect(merged.flags).toEqual([{ metric: 'avgWatt', col: 'total', msg: 'Fotos widersprechen sich (113 / 118)' }])
  })

  it('prefers complete rows over partial ones and drops their flag', () => {
    const merged: IParseResult = mergeService.merge([
      { metrics: { avgRpm: cols(null, null, null, 27) }, flags: [{ metric: 'avgRpm', msg: 'Spalten unklar' }] },
      { metrics: { avgRpm: cols(0, 42, 27, 42) }, flags: [] }
    ])
    expect(merged.metrics.avgRpm).toEqual(cols(0, 42, 27, 42))
    expect(msgs(merged.flags, 'avgRpm')).toEqual(['Fotos widersprechen sich (42 / 27)'])
  })

  it('fills gaps from later photos', () => {
    const merged: IParseResult = mergeService.merge([
      { metrics: { avgHr: cols(null, 137, null, 137) }, flags: [] },
      { metrics: { avgHr: cols(null, null, 141, null) }, flags: [] }
    ])
    expect(merged.metrics.avgHr).toEqual(cols(null, 137, 141, 137))
  })
})

describe('check', () => {
  it('accepts the real workout', () => {
    expect(mergeService.check(GOOD)).toEqual([])
  })

  it('flags values out of range', () => {
    expect(msgs(mergeService.check(withValue('avgHr', 'training', 237)), 'avgHr')).toContain('Außerhalb 40–220')
  })

  it('flags sums that do not add up', () => {
    expect(msgs(mergeService.check(withValue('calories', 'total', 485)), 'calories')).toEqual(['Summe der Phasen ist 435'])
    expect(msgs(mergeService.check(withValue('elapsedTime', 'total', 1890)), 'elapsedTime')).toEqual(['Summe der Phasen ist 31:10'])
    expect(mergeService.check(withValue('distanceKm', 'total', 3.91))).toEqual([])
  })

  it('flags an average outside its phases (a wrong digit)', () => {
    expect(msgs(mergeService.check(withValue('avgWatt', 'total', 118)), 'avgWatt')).toEqual(['Schnitt liegt nicht zwischen den Phasen'])
    expect(msgs(mergeService.check(withValue('avgMets', 'total', 497)), 'avgMets')).toContain('Schnitt liegt nicht zwischen den Phasen')
  })

  it('flags a peak that is not the maximum', () => {
    expect(msgs(mergeService.check(withValue('peakRpm', 'total', 40)), 'peakRpm')).toContain('Maximum der Phasen ist 77')
  })

  it('skips phase rules when too few phases are known', () => {
    const metrics: Metrics = { ...GOOD, peakRpm: cols(null, null, 40, 77), calories: cols(0, null, 1, 435) }
    expect(mergeService.check(metrics)).toEqual([])
  })

  it('flags missing chart values', () => {
    const { avgHr: _hr, ...rest } = GOOD
    expect(mergeService.check({ ...rest, avgRpm: cols(0, 42, 27, null) })).toEqual([
      { metric: 'avgRpm', col: 'total', msg: 'Gesamt fehlt' },
      { metric: 'avgHr', col: 'total', msg: 'Gesamt fehlt' }
    ])
  })
})

describe('cross checks', () => {
  it('flags a peak below its average', () => {
    expect(msgs(mergeService.check(withValue('peakWatt', 'total', 9.6)), 'peakWatt')).toContain('Kleiner als der Schnitt')
  })

  it('flags a pace that does not fit the speed', () => {
    expect(msgs(mergeService.check(withValue('avgPace', 'total', 459)), 'avgPace')).toEqual(['Passt nicht zur Geschwindigkeit (≈ 8:00)'])
    expect(mergeService.check(withValue('avgPace', 'total', 482))).toEqual([])
  })
})
