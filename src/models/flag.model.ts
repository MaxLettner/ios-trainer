import type { ColKey, MetricKey } from './workout.model.ts'

export default interface IFlag {
  metric: MetricKey,
  col?: ColKey,
  msg: string
}

export const UNCLEAR: string = 'Spalten unklar'
