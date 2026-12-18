import { METRICS } from '../models/metrics.ts'
import type { IMetric } from '../models/metrics.ts'
import { COL_KEYS } from '../models/workout.model.ts'
import type IWorkout from '../models/workout.model.ts'
import type { ColKey } from '../models/workout.model.ts'

// one row per workout: iso date, then every metric x column; ';' separator, '.' decimal, times in seconds
export const toCsv = (workouts: IWorkout[]): string => {
  const header: string[] = ['date', ...METRICS.flatMap((metric: IMetric) => COL_KEYS.map((col: ColKey) => `${metric.key}_${col}`))]
  const rows: string[][] = workouts.map((workout: IWorkout) => [
    workout.date,
    ...METRICS.flatMap((metric: IMetric) => COL_KEYS.map((col: ColKey) => {
      const value: number|null|undefined = workout.metrics[metric.key]?.[col]
      return value === null || value === undefined ? '' : String(value)
    }))
  ])
  return [header, ...rows].map((row: string[]) => row.join(';')).join('\n') + '\n'
}
