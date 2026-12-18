import { Chart, LineController, LineElement, PointElement, LinearScale, TimeScale, Legend, Tooltip } from 'chart.js'
import type { ActiveElement, ChartDataset, ChartEvent } from 'chart.js'
import 'chartjs-adapter-date-fns'
import { de } from 'date-fns/locale'
import type IWorkout from '../models/workout.model.ts'
import type { MetricKey } from '../models/workout.model.ts'
import * as statsService from '../services/stats.service.ts'
import type { Range } from '../services/stats.service.ts'

Chart.register(LineController, LineElement, PointElement, LinearScale, TimeScale, Legend, Tooltip)

interface ISeries { key: MetricKey, label: string, color: string, axis: 'yW'|'yR' }

const SERIES: ISeries[] = [
  { key: 'avgWatt', label: 'Ø Watt', color: '#8aadf4', axis: 'yW' }, // macchiato: blue
  { key: 'avgHr', label: 'Ø HF', color: '#ed8796', axis: 'yR' },     // macchiato: red
  { key: 'avgRpm', label: 'Ø U/min', color: '#a6da95', axis: 'yR' }  // macchiato: green
]
const TEXT: string = '#a5adcb' // macchiato: subtext0
const GRID: string = '#494d64' // macchiato: surface1

type Point = { x: number, y: number|null }

// workouts oldest first; the rolling average uses all of them, the range only cuts what is shown
export const renderChart = (canvas: HTMLCanvasElement, workouts: IWorkout[], range: Range, rolling: boolean, onOpen: (id: string) => void): Chart<'line', Point[]> => {
  const start: Date|null = statsService.rangeStart(range)
  const shown: number[] = workouts
    .map((workout: IWorkout, i: number) => ({ i, time: new Date(workout.date).getTime() }))
    .filter((w: { time: number }) => !start || w.time >= start.getTime())
    .map((w: { i: number }) => w.i)
  const points = (values: (number|null)[]): Point[] => shown.map((i: number) => ({ x: new Date(workouts[i].date).getTime(), y: values[i] }))

  const datasets: ChartDataset<'line', Point[]>[] = SERIES.flatMap((series: ISeries) => {
    const values: (number|null)[] = workouts.map((workout: IWorkout) => workout.metrics[series.key]?.total ?? null)
    const line: ChartDataset<'line', Point[]> = {
      label: series.label,
      data: points(values),
      yAxisID: series.axis,
      borderColor: series.color,
      backgroundColor: series.color,
      pointRadius: 4,
      pointHitRadius: 12,
      spanGaps: false
    }
    if(!rolling) return [line]
    return [line, {
      label: `${series.label} (Schnitt ${statsService.ROLLING_WINDOW})`,
      data: points(statsService.rollingAverage(values)),
      yAxisID: series.axis,
      borderColor: series.color,
      borderDash: [6, 4],
      borderWidth: 1.5,
      pointRadius: 0,
      pointHitRadius: 0
    }]
  })

  return new Chart<'line', Point[]>(canvas, {
    type: 'line',
    data: { datasets },
    options: {
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'nearest', intersect: true },
      onClick: (_e: ChartEvent, elements: ActiveElement[]) => {
        if(elements.length) onOpen(workouts[shown[elements[0].index]].id)
      },
      scales: {
        x: {
          type: 'time',
          min: start?.getTime(),
          adapters: { date: { locale: de } },
          time: { tooltipFormat: 'dd.MM.yyyy HH:mm', displayFormats: { day: 'dd.MM', week: 'dd.MM', month: 'MMM yy' } },
          ticks: { color: TEXT, maxRotation: 0, autoSkipPadding: 12 },
          grid: { color: GRID }
        },
        yW: { position: 'left', title: { display: true, text: 'Watt', color: TEXT }, ticks: { color: TEXT }, grid: { color: GRID } },
        yR: { position: 'right', title: { display: true, text: 'bpm · U/min', color: TEXT }, ticks: { color: TEXT }, grid: { display: false } }
      },
      plugins: {
        legend: { labels: { color: TEXT, boxWidth: 12, filter: (item: { text: string }) => !item.text.includes('Schnitt') } },
        tooltip: { filter: (item: { dataset: { pointRadius?: unknown } }) => item.dataset.pointRadius !== 0 }
      }
    }
  })
}
