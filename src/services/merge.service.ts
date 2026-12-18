import { COL_KEYS } from '../models/workout.model.ts'
import type { ICols, MetricKey } from '../models/workout.model.ts'
import type IFlag from '../models/flag.model.ts'
import { UNCLEAR } from '../models/flag.model.ts'
import type { IParseResult } from './parser.service.ts'

const isUnclear = (result: IParseResult, key: MetricKey): boolean =>
  result.flags.some((flag: IFlag) => flag.metric === key && flag.msg === UNCLEAR)

// per metric and column the first non-null value wins, complete rows before partial ones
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
