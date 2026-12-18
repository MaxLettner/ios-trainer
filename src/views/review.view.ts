import { METRICS, COL_LABELS } from '../models/metrics.ts'
import type { IMetric } from '../models/metrics.ts'
import { COL_KEYS } from '../models/workout.model.ts'
import type IWorkout from '../models/workout.model.ts'
import type { ColKey, ICols, MetricKey } from '../models/workout.model.ts'
import * as formatService from '../services/format.service.ts'
import * as dbService from '../services/db.service.ts'
import * as router from '../router.ts'
import '../styles/review.css'

const PHASES: ColKey[] = ['warmup', 'training', 'cooldown']

const newDraft = (): IWorkout => ({
  id: crypto.randomUUID(),
  date: new Date().toISOString(),
  metrics: {},
  photoIds: [],
  createdAt: new Date().toISOString()
})

const input = (metric: IMetric, col: ColKey, value: number|null|undefined): string => `
  <label class="review-cell ${col === 'total' ? 'review-total' : ''}">
    <span>${COL_LABELS[col]}</span>
    <input data-metric="${metric.key}" data-col="${col}"
      ${metric.time ? 'type="text" placeholder="mm:ss"' : 'type="text" inputmode="decimal"'}
      value="${formatService.toInput(value, metric.time)}" autocomplete="off" />
  </label>
`

const row = (metric: IMetric, cols: ICols|undefined): string => `
  <section class="review-row" data-row="${metric.key}">
    <div class="review-head">
      <span class="review-label">${metric.label} <small class="muted">${metric.unit}</small></span>
      ${input(metric, 'total', cols?.total)}
      <button type="button" class="review-toggle" aria-label="Details">▾</button>
    </div>
    <div class="review-details" hidden>
      ${PHASES.map((col: ColKey) => input(metric, col, cols?.[col])).join('')}
    </div>
    <p class="review-flag"></p>
  </section>
`

// reads the form; returns null and marks invalid fields if any value can't be parsed
const readForm = (form: HTMLFormElement): Partial<Record<MetricKey, ICols>>|null => {
  const metrics: Partial<Record<MetricKey, ICols>> = {}
  let invalid: number = 0

  for(const metric of METRICS) {
    const rowEl: HTMLElement = form.querySelector(`[data-row="${metric.key}"]`) as HTMLElement
    const cols: ICols = { warmup: null, training: null, cooldown: null, total: null }
    let rowInvalid: boolean = false

    for(const col of COL_KEYS) {
      const field: HTMLInputElement = rowEl.querySelector(`[data-col="${col}"]`) as HTMLInputElement
      const value: number|null = formatService.parseValue(field.value, metric.time)
      const bad: boolean = value !== null && Number.isNaN(value)
      field.classList.toggle('flagged', bad)
      if(bad) {
        rowInvalid = true
        invalid++
        if(col !== 'total') (rowEl.querySelector('.review-details') as HTMLElement).hidden = false
      }
      cols[col] = bad ? null : value
    }

    (rowEl.querySelector('.review-flag') as HTMLElement).textContent = rowInvalid
      ? `Ungültiger Wert${metric.time ? ' (Format mm:ss)' : ''}`
      : ''
    if(COL_KEYS.some((col: ColKey) => cols[col] !== null)) metrics[metric.key] = cols
  }

  const summary: HTMLElement = form.querySelector('.review-summary') as HTMLElement
  summary.hidden = invalid === 0
  summary.textContent = `${invalid} ${invalid === 1 ? 'Wert' : 'Werte'} prüfen`
  return invalid === 0 ? metrics : null
}

const render = (root: HTMLElement): void => {
  const draft: IWorkout = newDraft()

  root.innerHTML = `
    <header class="review-header"><h1>Neues Training</h1></header>
    <form class="review-form" novalidate>
      <p class="review-summary" hidden></p>
      <label class="review-date">
        <span>Datum</span>
        <input type="datetime-local" name="date" value="${formatService.toLocalInput(draft.date)}" required />
      </label>
      ${METRICS.map((metric: IMetric) => row(metric, draft.metrics[metric.key])).join('')}
      <div class="bottom-bar">
        <button type="button" class="review-discard">Verwerfen</button>
        <button type="submit" class="btn-primary">Speichern</button>
      </div>
    </form>
  `

  const form: HTMLFormElement = root.querySelector('form') as HTMLFormElement

  form.addEventListener('click', (e: MouseEvent) => {
    const toggle: HTMLElement|null = (e.target as HTMLElement).closest('.review-toggle')
    if(!toggle) return
    const details: HTMLElement = toggle.closest('.review-row')!.querySelector('.review-details') as HTMLElement
    details.hidden = !details.hidden
    toggle.classList.toggle('open', !details.hidden)
  })

  form.querySelector('.review-discard')!.addEventListener('click', () => {
    if(confirm('Eingaben verwerfen?')) router.go('/')
  })

  form.addEventListener('submit', async(e: SubmitEvent) => {
    e.preventDefault()
    const metrics: Partial<Record<MetricKey, ICols>>|null = readForm(form)
    if(!metrics) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const dateValue: string = (form.elements.namedItem('date') as HTMLInputElement).value
    const date: Date = dateValue ? new Date(dateValue) : new Date()
    await dbService.save({ ...draft, date: date.toISOString(), metrics })
    router.go(`/training/${draft.id}`)
  })
}

export default render
