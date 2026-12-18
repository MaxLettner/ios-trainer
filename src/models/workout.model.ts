export type ColKey = 'warmup'|'training'|'cooldown'|'total'
export type ICols = Record<ColKey, number|null>
export type MetricKey = 'elapsedTime'|'distanceKm'|'calories'|'avgWatt'|'avgPace'|'avgSpeed'
  |'avgMets'|'avgRpm'|'avgHr'|'avgResistance'|'peakSpeed'|'peakWatt'|'peakMets'
  |'peakRpm'|'peakHr'|'peakResistance'

export const COL_KEYS: ColKey[] = ['warmup', 'training', 'cooldown', 'total']

export default interface IWorkout {
  id: string,
  date: string,
  metrics: Partial<Record<MetricKey, ICols>>,
  photoIds: string[],
  createdAt: string
}
