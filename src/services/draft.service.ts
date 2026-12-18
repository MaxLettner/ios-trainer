import type { ICols, MetricKey } from '../models/workout.model.ts'
import type IFlag from '../models/flag.model.ts'

// capture -> review hand-over; memory only, lost if ios kills the app
export interface IDraft {
  date: string,
  metrics: Partial<Record<MetricKey, ICols>>,
  flags: IFlag[],
  photos: File[]
}

let draft: IDraft|undefined

export const set = (value: IDraft): void => {
  draft = value
}

export const get = (): IDraft|undefined => draft

export const clear = (): void => {
  draft = undefined
}
