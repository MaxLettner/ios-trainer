import { METRICS } from '../models/metrics.ts'
import type { IMetric } from '../models/metrics.ts'
import { COL_KEYS } from '../models/workout.model.ts'
import type IWorkout from '../models/workout.model.ts'
import type { ColKey } from '../models/workout.model.ts'
import * as dbService from '../services/db.service.ts'
import * as formatService from '../services/format.service.ts'
import * as router from '../router.ts'
import { renderPhotos } from './photos.ts'
import * as shareService from '../services/share.service.ts'
import type IPhoto from '../models/photo.model.ts'
import '../styles/detail.css'

// short headers so all 4 columns fit on a phone
const COL_SHORT: Record<ColKey, string> = { warmup: 'Aufw.', training: 'Train.', cooldown: 'Abw.', total: 'Gesamt' }

const row = (workout: IWorkout, metric: IMetric): string => `
  <tr>
    <th>${metric.label} <small class="muted">${metric.unit}</small></th>
    ${COL_KEYS.map((col: ColKey) => `<td>${formatService.formatValue(workout.metrics[metric.key]?.[col], metric.time)}</td>`).join('')}
  </tr>
`

const render = async(root: HTMLElement, params: Record<string, string>): Promise<(() => void)|void> => {
  const workout: IWorkout|undefined = await dbService.get(params.id)
  if(!workout) {
    router.go('/')
    return
  }

  root.innerHTML = `
    <header class="detail-header">
      <a class="btn" href="#/" aria-label="Zurück">‹</a>
      <h1>${formatService.formatDate(workout.date)}</h1>
    </header>
    <div class="detail-scroll">
      <table class="detail-table">
        <thead><tr><th></th>${COL_KEYS.map((col: ColKey) => `<th>${COL_SHORT[col]}</th>`).join('')}</tr></thead>
        <tbody>${METRICS.map((metric: IMetric) => row(workout, metric)).join('')}</tbody>
      </table>
    </div>
    <div class="detail-photos"></div>
    <div class="detail-share"></div>
    <div class="bottom-bar">
      <a class="btn" href="#/training/${workout.id}/bearbeiten">Bearbeiten</a>
      <button class="btn-danger detail-delete">Löschen</button>
    </div>
  `

  root.querySelector('.detail-delete')!.addEventListener('click', async() => {
    if(!confirm('Training löschen?')) return
    await dbService.remove(workout.id)
    router.go('/')
  })

  const photos: IPhoto[] = await dbService.getPhotos(workout.id)
  const share: HTMLElement = root.querySelector('.detail-share') as HTMLElement
  share.innerHTML = photos.map((_p: IPhoto, i: number) => `<button type="button" data-index="${i}">Foto ${i + 1} teilen/speichern</button>`).join('')
  share.addEventListener('click', (e: Event) => {
    const button: HTMLElement|null = (e.target as HTMLElement).closest('[data-index]')
    if(!button) return
    const photo: IPhoto = photos[Number(button.dataset.index)]
    shareService.shareFile(new File([photo.blob], photo.name || `foto-${Number(button.dataset.index) + 1}.jpg`, { type: photo.blob.type || 'image/jpeg' }))
  })
  return renderPhotos(root.querySelector('.detail-photos') as HTMLElement, photos.map((photo: IPhoto) => photo.blob))
}

export default render
