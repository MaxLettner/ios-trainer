import type { ColKey, MetricKey } from './workout.model.ts'

export type MetricKind = 'sum'|'avg'|'peak'

export interface IMetric {
  key: MetricKey,
  labels: string[],        // table labels as printed on the screen
  summaryLabels: string[], // summary page labels, fill only total
  kind: MetricKind,
  time: boolean,           // stored as seconds, shown as mm:ss
  decimals: number,        // decimals the console shows, used to restore lost decimal points
  label: string,
  unit: string,
  min: number|null,
  max: number|null
}

// single source of truth per metric: parser, checks, forms and csv read from here
export const METRICS: IMetric[] = [
  { key: 'elapsedTime', labels: ['Verstrichene Zeit'], summaryLabels: ['Dauer gesamt'], kind: 'sum', time: true, decimals: 0, label: 'Zeit', unit: 'min:s', min: 0, max: 6 * 3600 },
  { key: 'distanceKm', labels: ['Entfernung'], summaryLabels: ['Strecke gesamt'], kind: 'sum', time: false, decimals: 2, label: 'Strecke', unit: 'km', min: 0, max: 100 },
  { key: 'calories', labels: ['Kalorien'], summaryLabels: ['Kalorien gesamt'], kind: 'sum', time: false, decimals: 0, label: 'Kalorien', unit: 'kcal', min: 0, max: 3000 },
  { key: 'avgWatt', labels: ['Durchschnittliche Wattzahl'], summaryLabels: ['Leistung'], kind: 'avg', time: false, decimals: 0, label: 'Ø Watt', unit: 'W', min: 0, max: 600 },
  { key: 'avgPace', labels: ['Durchschnittstempo'], summaryLabels: [], kind: 'avg', time: true, decimals: 0, label: 'Ø Tempo', unit: 'min/km', min: null, max: null },
  { key: 'avgSpeed', labels: ['Durchschnittliche Geschwindigkeit'], summaryLabels: [], kind: 'avg', time: false, decimals: 1, label: 'Ø Geschw.', unit: 'km/h', min: 0, max: 60 },
  { key: 'avgMets', labels: ['Durchschnittliche Mets'], summaryLabels: [], kind: 'avg', time: false, decimals: 2, label: 'Ø METs', unit: '', min: 0, max: 30 },
  { key: 'avgRpm', labels: ['Durchschnittliche Drehzahl'], summaryLabels: [], kind: 'avg', time: false, decimals: 0, label: 'Ø Drehzahl', unit: 'U/min', min: 0, max: 200 },
  { key: 'avgHr', labels: ['Durchschnittliche Herzfrequenz'], summaryLabels: [], kind: 'avg', time: false, decimals: 0, label: 'Ø Herzfrequenz', unit: 'bpm', min: 40, max: 220 },
  { key: 'avgResistance', labels: ['Durchschnittlicher Widerstand'], summaryLabels: [], kind: 'avg', time: false, decimals: 0, label: 'Ø Widerstand', unit: '', min: 0, max: 30 },
  { key: 'peakSpeed', labels: ['Spitzengeschwindigkeit'], summaryLabels: [], kind: 'peak', time: false, decimals: 1, label: 'Max. Geschw.', unit: 'km/h', min: 0, max: 80 },
  { key: 'peakWatt', labels: ['Spitzenwatt'], summaryLabels: [], kind: 'peak', time: false, decimals: 0, label: 'Max. Watt', unit: 'W', min: 0, max: 1000 },
  { key: 'peakMets', labels: ['Peak Mets'], summaryLabels: [], kind: 'peak', time: false, decimals: 2, label: 'Max. METs', unit: '', min: 0, max: 30 },
  { key: 'peakRpm', labels: ['Spitzendrehzahl'], summaryLabels: [], kind: 'peak', time: false, decimals: 0, label: 'Max. Drehzahl', unit: 'U/min', min: 0, max: 200 },
  { key: 'peakHr', labels: ['Spitzenherzfrequenz'], summaryLabels: [], kind: 'peak', time: false, decimals: 0, label: 'Max. Herzfrequenz', unit: 'bpm', min: 40, max: 220 },
  { key: 'peakResistance', labels: ['Spitzenwiderstand'], summaryLabels: [], kind: 'peak', time: false, decimals: 0, label: 'Max. Widerstand', unit: '', min: 0, max: 30 }
]

export const COL_LABELS: Record<ColKey, string> = {
  warmup: 'Aufwärmen',
  training: 'Training',
  cooldown: 'Abwärmen',
  total: 'Gesamt'
}
