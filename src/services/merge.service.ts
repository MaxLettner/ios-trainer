import { COL_KEYS } from '../models/workout.model.ts'
import type { ColKey, ICols, MetricKey } from '../models/workout.model.ts'
import { METRICS } from '../models/metrics.ts'
import type { IMetric } from '../models/metrics.ts'
import { formatValue } from './format.service.ts'
import type IFlag from '../models/flag.model.ts'
import { UNCLEAR } from '../models/flag.model.ts'
import type { IParseResult } from './parser.service.ts'

const isUnclear = (result: IParseResult, key: MetricKey): boolean =>
  result.flags.some((flag: IFlag) => flag.metric === key && flag.msg === UNCLEAR)

// per metric and column the first non-null value wins, complete rows before partial ones
const PHASES: ColKey[] = ['warmup', 'training', 'cooldown']

export const merge = (results: IParseResult[]): IParseResult => {
  const metrics: Partial<Record<MetricKey, ICols>> = {}
  const flags: IFlag[] = []
  const keys: Set<MetricKey> = new Set(results.flatMap((result: IParseResult) => Object.keys(result.metrics) as MetricKey[]))

  for(const key of keys) {
    const sources: IParseResult[] = results
      .filter((result: IParseResult) => result.metrics[key])
      .sort((a: IParseResult, b: IParseResult) => Number(isUnclear(a, key)) - Number(isUnclear(b, key)))
    const target: ICols = metrics[key] = { warmup: null, training: null, cooldown: null, total: null }

    for(const source of sources) {
      for(const col of COL_KEYS) {
        const value: number|null = source.metrics[key]![col]
        if(value === null) continue
        if(target[col] === null) target[col] = value
        else if(target[col] !== value) flags.push({ metric: key, col, msg: `Fotos widersprechen sich (${target[col]} / ${value})` })
      }
    }
    // a partial row only matters if no photo had the complete one
    const best: IParseResult = sources[0]
    flags.push(...sources.flatMap((source: IParseResult) => source.flags)
      .filter((flag: IFlag) => flag.metric === key && (flag.msg !== UNCLEAR || isUnclear(best, key))))
  }
  return { metrics, flags }
}

const MUST_HAVE: MetricKey[] = ['avgWatt', 'avgHr', 'avgRpm'] // they feed the chart

const show = (value: number, metric: IMetric): string => formatValue(value, metric.time)

// plausibility warnings; never blocks saving
export const check = (metrics: Partial<Record<MetricKey, ICols>>): IFlag[] => {
  const flags: IFlag[] = []

  for(const metric of METRICS) {
    const cols: ICols|undefined = metrics[metric.key]
    if((cols?.total ?? null) === null && MUST_HAVE.includes(metric.key)) flags.push({ metric: metric.key, col: 'total', msg: 'Gesamt fehlt' })
    if(!cols) continue

    for(const col of COL_KEYS) {
      const value: number|null = cols[col]
      if(value === null) continue
      if((metric.min !== null && value < metric.min) || (metric.max !== null && value > metric.max)) {
        flags.push({ metric: metric.key, col, msg: `Außerhalb ${show(metric.min ?? 0, metric)}–${show(metric.max ?? 0, metric)}` })
      }
    }

    const total: number|null = cols.total
    const phases: number[] = PHASES.map((col: ColKey) => cols[col]).filter((v: number|null): v is number => v !== null)
    if(total === null) continue

    if(metric.kind === 'sum' && phases.length === 3) {
      const tolerance: number = metric.time ? 2 : metric.decimals > 0 ? 0.02 : 2
      const sum: number = phases.reduce((a: number, b: number) => a + b, 0)
      if(Math.abs(sum - total) > tolerance + 1e-9) flags.push({ metric: metric.key, col: 'total', msg: `Summe der Phasen ist ${show(Number(sum.toFixed(2)), metric)}` })
    }
    // with fewer than two phases a missing one could be the extreme value
    if(metric.kind === 'avg' && phases.length >= 2 && (total < Math.min(...phases) - 1 || total > Math.max(...phases) + 1)) {
      flags.push({ metric: metric.key, col: 'total', msg: 'Schnitt liegt nicht zwischen den Phasen' })
    }
    if(metric.kind === 'peak' && phases.length >= 2 && Math.abs(Math.max(...phases) - total) > 0.5) {
      flags.push({ metric: metric.key, col: 'total', msg: `Maximum der Phasen ist ${show(Math.max(...phases), metric)}` })
    }
  }
  return [...flags, ...crossCheck(metrics)]
}

const PEAK_OF: [MetricKey, MetricKey][] = [
  ['peakSpeed', 'avgSpeed'], ['peakWatt', 'avgWatt'], ['peakMets', 'avgMets'],
  ['peakRpm', 'avgRpm'], ['peakHr', 'avgHr'], ['peakResistance', 'avgResistance']
]

// rules between metrics: a peak is never below its average, pace follows from speed
const crossCheck = (metrics: Partial<Record<MetricKey, ICols>>): IFlag[] => {
  const flags: IFlag[] = []
  for(const [peak, avg] of PEAK_OF) {
    const peakTotal: number|null = metrics[peak]?.total ?? null
    const avgTotal: number|null = metrics[avg]?.total ?? null
    if(peakTotal !== null && avgTotal !== null && peakTotal < avgTotal - 0.5) flags.push({ metric: peak, col: 'total', msg: 'Kleiner als der Schnitt' })
  }

  const pace: number|null = metrics.avgPace?.total ?? null
  const speed: number|null = metrics.avgSpeed?.total ?? null
  if(pace !== null && speed !== null && speed > 0.5) {
    // speed is shown with one decimal, so allow its rounding
    const tolerance: number = 3600 / (speed - 0.05) - 3600 / speed + 1
    if(Math.abs(pace - 3600 / speed) > tolerance) flags.push({ metric: 'avgPace', col: 'total', msg: `Passt nicht zur Geschwindigkeit (≈ ${formatValue(Math.round(3600 / speed), true)})` })
  }
  return flags
}
