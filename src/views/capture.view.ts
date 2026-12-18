import type { IParseResult } from '../services/parser.service.ts'
import type { IOcrEngine } from '../services/ocr.service.ts'
import * as ocrService from '../services/ocr.service.ts'
import * as parserService from '../services/parser.service.ts'
import * as mergeService from '../services/merge.service.ts'
import * as exifService from '../services/exif.service.ts'
import * as draftService from '../services/draft.service.ts'
import * as router from '../router.ts'
import { renderPhotos } from './photos.ts'
import '../styles/capture.css'

// absolute, because the tesseract worker runs from a blob url
const TESSERACT: string = new URL(`${import.meta.env.BASE_URL}tesseract`, location.href).href

const render = (root: HTMLElement): () => void => {
  const files: File[] = []
  let engine: IOcrEngine|undefined
  let photoCleanup: () => void = () => {}
  let leaving: boolean = false

  root.innerHTML = `
    <header class="capture-header">
      <a class="btn" href="#/" aria-label="Zurück">‹</a>
      <h1>Neues Training</h1>
    </header>
    <div class="capture-photos"></div>
    <label class="btn capture-pick">
      <span>Foto aufnehmen / auswählen</span>
      <input type="file" accept="image/*" multiple hidden />
    </label>
    <div class="capture-progress" hidden>
      <p></p>
      <progress max="1" value="0"></progress>
    </div>
    <details class="capture-paste">
      <summary>Text einfügen</summary>
      <p class="muted">Im Foto-App Text markieren (Live Text), kopieren und hier einfügen. Mehrere Fotos nacheinander einfügen.</p>
      <textarea rows="8" placeholder="Text aus den Fotos"></textarea>
      <button type="button" class="capture-paste-apply">Text übernehmen</button>
    </details>
    <div class="bottom-bar">
      <button type="button" class="capture-manual">Manuell eingeben</button>
      <button type="button" class="btn-primary capture-read" disabled>Auslesen</button>
    </div>
  `

  const input: HTMLInputElement = root.querySelector('input[type=file]') as HTMLInputElement
  const readButton: HTMLButtonElement = root.querySelector('.capture-read') as HTMLButtonElement
  const progress: HTMLElement = root.querySelector('.capture-progress') as HTMLElement

  const showPhotos = (): void => {
    photoCleanup()
    photoCleanup = renderPhotos(root.querySelector('.capture-photos') as HTMLElement, files)
    root.querySelector('.capture-pick span')!.textContent = files.length ? 'Weiteres Foto' : 'Foto aufnehmen / auswählen'
    readButton.disabled = files.length === 0
  }

  const checked = (result: IParseResult): IParseResult => ({ metrics: result.metrics, flags: [...result.flags, ...mergeService.check(result.metrics)] })

  const toReview = async(result: IParseResult): Promise<void> => {
    draftService.set({ date: await exifService.workoutDate(files), metrics: result.metrics, flags: result.flags, photos: [...files] })
    router.go('/neu/pruefen')
  }

  input.addEventListener('change', () => {
    files.push(...Array.from(input.files ?? []))
    input.value = ''
    showPhotos()
  })

  root.querySelector('.capture-manual')!.addEventListener('click', () => toReview({ metrics: {}, flags: [] }))

  root.querySelector('.capture-paste-apply')!.addEventListener('click', () => {
    const text: string = (root.querySelector('.capture-paste textarea') as HTMLTextAreaElement).value
    toReview(checked(parserService.parse(text.split('\n'))))
  })

  readButton.addEventListener('click', async() => {
    root.querySelectorAll('button, .capture-pick').forEach((el: Element) => el.classList.add('busy'))
    progress.hidden = false
    const label: HTMLElement = progress.querySelector('p') as HTMLElement
    const bar: HTMLProgressElement = progress.querySelector('progress') as HTMLProgressElement
    engine ??= ocrService.createTesseract({ workerPath: `${TESSERACT}/worker.min.js`, corePath: `${TESSERACT}/`, langPath: TESSERACT })

    try {
      const results: IParseResult[] = []
      for(let i: number = 0; i < files.length; i++) {
        const update = (p: number): void => {
          label.textContent = `Foto ${i + 1}/${files.length} wird gelesen … ${Math.round(p * 100)} %`
          bar.value = (i + p) / files.length
        }
        update(0)
        const canvas: HTMLCanvasElement = await ocrService.toCanvas(files[i])
        results.push(parserService.parse(ocrService.wordsToLines(await engine.recognize(canvas, update))))
        if(leaving) return
      }
      await toReview(checked(mergeService.merge(results)))
    } catch(err) {
      console.error(err)
      label.textContent = 'Lesen fehlgeschlagen. Werte manuell eingeben oder Text einfügen.'
      root.querySelectorAll('.busy').forEach((el: Element) => el.classList.remove('busy'))
    }
  })

  return () => {
    leaving = true
    photoCleanup()
    engine?.terminate()
  }
}

export default render
