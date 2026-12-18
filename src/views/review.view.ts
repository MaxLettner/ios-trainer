import { METRICS, COL_LABELS } from '../models/metrics.ts'
import type { IMetric } from '../models/metrics.ts'
import { COL_KEYS } from '../models/workout.model.ts'
import type IWorkout from '../models/workout.model.ts'
import type { ColKey, ICols, MetricKey } from '../models/workout.model.ts'
import * as formatService from '../services/format.service.ts'
import * as dbService from '../services/db.service.ts'
import * as draftService from '../services/draft.service.ts'
import type { IDraft } from '../services/draft.service.ts'
import type IFlag from '../models/flag.model.ts'
import { UNCLEAR } from '../models/flag.model.ts'
import type IPhoto from '../models/photo.model.ts'
import * as router from '../router.ts'
import { renderPhotos } from './photos.ts'
import '../styles/review.css'

const PHASES: ColKey[] = ['warmup', 'training', 'cooldown']

const input = (metric: IMetric, col: ColKey, value: number|null|undefined, flagged: boolean): string => `
  <label class="review-cell ${col === 'total' ? 'review-total' : ''}">
    <span>${COL_LABELS[col]}</span>
    <input data-metric="${metric.key}" data-col="${col}" class="${flagged ? 'flagged' : ''}"
      ${metric.time ? 'type="text" placeholder="mm:ss"' : 'type="text" inputmode="decimal"'}
      value="${formatService.toInput(value, metric.time)}" autocomplete="off" />
  </label>
`

// a flag without a column marks the total; unclear columns only show the message
const isFlagged = (flags: IFlag[], col: ColKey): boolean => flags.some((flag: IFlag) => flag.msg !== UNCLEAR && (flag.col ?? 'total') === col)

const row = (metric: IMetric, cols: ICols|undefined, flags: IFlag[]): string => {
  const open: boolean = PHASES.some((col: ColKey) => isFlagged(flags, col))
  return `
    <section class="review-row" data-row="${metric.key}">
      <div class="review-head">
        <span class="review-label">${metric.label} <small class="muted">${metric.unit}</small></span>
        ${input(metric, 'total', cols?.total, isFlagged(flags, 'total'))}
        <button type="button" class="review-toggle ${open ? 'open' : ''}" aria-label="Details">▾</button>
      </div>
      <div class="review-details" ${open ? '' : 'hidden'}>
        ${PHASES.map((col: ColKey) => input(metric, col, cols?.[col], isFlagged(flags, col))).join('')}
      </div>
      <p class="review-flag">${[...new Set(flags.map((flag: IFlag) => flag.msg))].join(' · ')}</p>
      <p class="review-error"></p>
    </section>
  `
}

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
      field.classList.toggle('invalid', bad)
      if(bad) {
        rowInvalid = true
        invalid++
        if(col !== 'total') (rowEl.querySelector('.review-details') as HTMLElement).hidden = false
      }
      cols[col] = bad ? null : value
    }

    (rowEl.querySelector('.review-error') as HTMLElement).textContent = rowInvalid
      ? `Ungültiger Wert${metric.time ? ' (Format mm:ss)' : ''}`
      : ''
    if(COL_KEYS.some((col: ColKey) => cols[col] !== null)) metrics[metric.key] = cols
  }

  if(invalid === 0) return metrics
  const summary: HTMLElement = form.querySelector('.review-summary') as HTMLElement
  summary.hidden = false
  summary.textContent = `${invalid} ${invalid === 1 ? 'Wert ungültig' : 'Werte ungültig'}`
  return null
}

// new workout from the capture draft, or edit mode (values and date only) with an id
const render = async(root: HTMLElement, params: Record<string, string>): Promise<(() => void)|void> => {
  const existing: IWorkout|undefined = params.id ? await dbService.get(params.id) : undefined
  if(params.id && !existing) return router.go('/')
  const draft: IDraft = existing
    ? { date: existing.date, metrics: existing.metrics, flags: [], photos: [] }
    : draftService.get() ?? { date: new Date().toISOString(), metrics: {}, flags: [], photos: [] }
  const photoBlobs: Blob[] = existing
    ? (await dbService.getPhotos(existing.id)).map((photo: IPhoto) => photo.blob)
    : draft.photos
  const back: string = existing ? `/training/${existing.id}` : '/'
  const flagsOf = (key: MetricKey): IFlag[] => draft.flags.filter((flag: IFlag) => flag.metric === key)
  const flagCount: number = METRICS.filter((metric: IMetric) => flagsOf(metric.key).length > 0).length

  root.innerHTML = `
    <header class="review-header"><h1>${existing ? 'Training bearbeiten' : 'Neues Training'}</h1></header>
    <div class="review-photos"></div>
    <form class="review-form" novalidate>
      <p class="review-summary" ${flagCount ? '' : 'hidden'}>${flagCount} ${flagCount === 1 ? 'Wert' : 'Werte'} prüfen</p>
      <label class="review-date">
        <span>Datum</span>
        <input type="datetime-local" name="date" value="${formatService.toLocalInput(draft.date)}" required />
      </label>
      ${METRICS.map((metric: IMetric) => row(metric, draft.metrics[metric.key], flagsOf(metric.key))).join('')}
      <div class="bottom-bar">
        <button type="button" class="review-discard">${existing ? 'Abbrechen' : 'Verwerfen'}</button>
        <button type="submit" class="btn-primary">Speichern</button>
      </div>
    </form>
  `

  const form: HTMLFormElement = root.querySelector('form') as HTMLFormElement
  const photoCleanup: () => void = renderPhotos(root.querySelector('.review-photos') as HTMLElement, photoBlobs)

  form.addEventListener('click', (e: MouseEvent) => {
    const toggle: HTMLElement|null = (e.target as HTMLElement).closest('.review-toggle')
    if(!toggle) return
    const details: HTMLElement = toggle.closest('.review-row')!.querySelector('.review-details') as HTMLElement
    details.hidden = !details.hidden
    toggle.classList.toggle('open', !details.hidden)
  })

  form.querySelector('.review-discard')!.addEventListener('click', () => {
    if(!confirm('Eingaben verwerfen?')) return
    if(!existing) draftService.clear()
    router.go(back)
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
    if(existing) {
      await dbService.save({ ...existing, date: date.toISOString(), metrics })
      router.go(back)
      return
    }
    const id: string = crypto.randomUUID()
    const photos: IPhoto[] = draft.photos.map((file: File) => ({ id: crypto.randomUUID(), workoutId: id, blob: file, name: file.name }))
    const workout: IWorkout = {
      id,
      date: date.toISOString(),
      metrics,
      photoIds: photos.map((photo: IPhoto) => photo.id),
      createdAt: new Date().toISOString()
    }
    await dbService.save(workout, photos)
    draftService.clear()
    router.go(`/training/${id}`)
  })

  return photoCleanup
}

export default render
