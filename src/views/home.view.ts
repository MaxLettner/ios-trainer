import type IWorkout from '../models/workout.model.ts'
import type { MetricKey } from '../models/workout.model.ts'
import * as dbService from '../services/db.service.ts'
import * as formatService from '../services/format.service.ts'
import type { Range } from '../services/stats.service.ts'
import * as router from '../router.ts'
import * as csvService from '../services/csv.service.ts'
import * as shareService from '../services/share.service.ts'
import { renderChart } from './chart.ts'
import '../styles/home.css'

const RANGES: [Range, string][] = [['week', 'Woche'], ['month', 'Monat'], ['quarter', '3 Monate'], ['all', 'Alle']]

// kept while the app runs, so returning from a workout keeps the view
let range: Range = 'all'
let rolling: boolean = false

const total = (workout: IWorkout, key: MetricKey): string => formatService.formatValue(workout.metrics[key]?.total, false)

const item = (workout: IWorkout): string => `
  <li>
    <a class="home-item" href="#/training/${workout.id}">
      <span class="home-date">${formatService.formatDate(workout.date)}</span>
      <span class="home-values">
        <span class="watt">${total(workout, 'avgWatt')} W</span>
        <span class="hr">${total(workout, 'avgHr')} bpm</span>
        <span class="rpm">${total(workout, 'avgRpm')} U/min</span>
      </span>
    </a>
  </li>
`

const render = async(root: HTMLElement): Promise<() => void> => {
  const workouts: IWorkout[] = await dbService.getAll()
  const persisted: boolean = await navigator.storage?.persisted?.() ?? true

  root.innerHTML = `
    <header class="home-header"><h1>Crosstrainer</h1></header>
    ${persisted ? '' : '<p class="home-warning">Speicher nicht dauerhaft: regelmäßig exportieren</p>'}
    ${workouts.length === 0 ? '<p class="home-empty">Noch keine Trainings</p>' : `
      <section class="home-chart">
        <div class="home-ranges">
          ${RANGES.map(([key, label]: [Range, string]) => `<button type="button" data-range="${key}" class="${key === range ? 'active' : ''}">${label}</button>`).join('')}
        </div>
        <div class="home-canvas"><canvas></canvas></div>
        <label class="home-rolling"><input type="checkbox" ${rolling ? 'checked' : ''} /> Gleitender Schnitt</label>
      </section>
      <ul class="home-list">${workouts.map(item).join('')}</ul>
      <footer class="home-footer"><button type="button" class="home-csv">CSV exportieren</button></footer>
    `}
    <div class="bottom-bar"><a class="btn btn-primary" href="#/neu">Neues Training</a></div>
  `
  if(workouts.length === 0) return () => {}

  const canvas: HTMLCanvasElement = root.querySelector('canvas') as HTMLCanvasElement
  const oldestFirst: IWorkout[] = [...workouts].reverse()
  let chart: ReturnType<typeof renderChart>|undefined
  const draw = (): void => {
    chart?.destroy()
    chart = renderChart(canvas, oldestFirst, range, rolling, (id: string) => router.go(`/training/${id}`))
  }
  draw()

  root.querySelector('.home-ranges')!.addEventListener('click', (e: Event) => {
    const button: HTMLElement|null = (e.target as HTMLElement).closest('[data-range]')
    if(!button) return
    range = button.dataset.range as Range
    root.querySelectorAll('[data-range]').forEach((b: Element) => b.classList.toggle('active', b === button))
    draw()
  })
  root.querySelector('.home-csv')!.addEventListener('click', () => {
    const day: string = formatService.toLocalInput(new Date().toISOString()).slice(0, 10)
    shareService.shareFile(new File([csvService.toCsv(oldestFirst)], `crosstrainer-${day}.csv`, { type: 'text/csv' }))
  })
  root.querySelector('.home-rolling input')!.addEventListener('change', (e: Event) => {
    rolling = (e.target as HTMLInputElement).checked
    draw()
  })

  return () => chart?.destroy()
}

export default render
