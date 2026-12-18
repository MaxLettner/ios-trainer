import type IWorkout from '../models/workout.model.ts'
import type { MetricKey } from '../models/workout.model.ts'
import * as dbService from '../services/db.service.ts'
import * as formatService from '../services/format.service.ts'
import '../styles/home.css'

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

const render = async(root: HTMLElement): Promise<void> => {
  const workouts: IWorkout[] = await dbService.getAll()
  const persisted: boolean = await navigator.storage?.persisted?.() ?? true

  root.innerHTML = `
    <header class="home-header"><h1>Crosstrainer</h1></header>
    ${persisted ? '' : '<p class="home-warning">Speicher nicht dauerhaft: regelmäßig exportieren</p>'}
    ${workouts.length === 0
      ? '<p class="home-empty">Noch keine Trainings</p>'
      : `<ul class="home-list">${workouts.map(item).join('')}</ul>`}
    <div class="bottom-bar"><a class="btn btn-primary" href="#/neu">Neues Training</a></div>
  `
}

export default render
