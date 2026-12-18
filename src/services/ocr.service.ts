import { createWorker, OEM, PSM } from 'tesseract.js'
import type { Worker, Block, Paragraph, Line, Word } from 'tesseract.js'
import { preprocess } from './preprocess.service.ts'
import type { IRgba } from './preprocess.service.ts'

export interface IOcrWord { text: string, x0: number, y0: number, x1: number, y1: number, conf: number }

export interface IOcrEngine {
  recognize(image: HTMLCanvasElement|Uint8Array, onProgress?: (p: number) => void): Promise<IOcrWord[]>,
  terminate(): Promise<void>
}

export interface IOcrPaths { workerPath?: string, corePath?: string, langPath: string }

// lone glyphs that come from the white grid lines between the table columns
const GRID_GLYPHS: string[] = ['|', 'I', 'l', '!', '[', ']']

// tesseract implementation; one worker per capture session
export const createTesseract = (paths: IOcrPaths, psm: PSM = PSM.SPARSE_TEXT): IOcrEngine => {
  let progress: ((p: number) => void)|undefined
  let workerPromise: Promise<Worker>|undefined

  const worker = (): Promise<Worker> => {
    workerPromise ??= (async(): Promise<Worker> => {
      const w: Worker = await createWorker('eng', OEM.LSTM_ONLY, {
        ...paths,
        logger: (m: { status: string, progress: number }) => {
          if(m.status === 'recognizing text') progress?.(m.progress)
        }
      })
      // sauvola (2) copes with the uneven light; the global default loses the whole table
      await w.setParameters({ tessedit_pageseg_mode: psm, thresholding_method: '2' as never })
      return w
    })()
    return workerPromise
  }

  return {
    recognize: async(image: HTMLCanvasElement|Uint8Array, onProgress?: (p: number) => void): Promise<IOcrWord[]> => {
      progress = onProgress
      const result = await (await worker()).recognize(image, {}, { blocks: true })
      return (result.data.blocks ?? []).flatMap((block: Block) => block.paragraphs.flatMap((paragraph: Paragraph) =>
        paragraph.lines.flatMap((line: Line) => line.words.map((word: Word) => ({
          text: word.text,
          conf: word.confidence,
          ...word.bbox
        })))))
    },
    terminate: async(): Promise<void> => {
      if(workerPromise) await (await workerPromise).terminate()
      workerPromise = undefined
    }
  }
}

// tuned on the fixtures: small table digits need more pixels than 2000
export const LONG_EDGE: number = 3500

// photo -> preprocessed canvas; createImageBitmap applies the exif orientation
export const toCanvas = async(file: Blob): Promise<HTMLCanvasElement> => {
  const bitmap: ImageBitmap = await createImageBitmap(file)
  const scale: number = LONG_EDGE / Math.max(bitmap.width, bitmap.height)
  const canvas: HTMLCanvasElement = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx: CanvasRenderingContext2D = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const image: IRgba = preprocess(ctx.getImageData(0, 0, canvas.width, canvas.height))
  ctx.putImageData(new ImageData(image.data as Uint8ClampedArray<ArrayBuffer>, image.width, image.height), 0, 0)
  return canvas
}

const centre = (word: IOcrWord): number => (word.y0 + word.y1) / 2

// groups words into text rows; chains left to right so rows of tilted photos stay together
export const wordsToLines = (words: IOcrWord[]): string[] => {
  const kept: IOcrWord[] = words
    .filter((word: IOcrWord) => word.text.trim() !== '' && !(word.text.length === 1 && GRID_GLYPHS.includes(word.text)))
    .sort((a: IOcrWord, b: IOcrWord) => a.x0 - b.x0)
  if(kept.length === 0) return []

  const heights: number[] = kept.map((word: IOcrWord) => word.y1 - word.y0).sort((a: number, b: number) => a - b)
  const tolerance: number = heights[Math.floor(heights.length / 2)] * 0.6
  const rows: IOcrWord[][] = []

  for(const word of kept) {
    let best: IOcrWord[]|undefined
    let bestDistance: number = tolerance
    for(const row of rows) {
      const last: IOcrWord = row[row.length - 1]
      if(last.x1 > word.x0 + 5) continue // the row already has a word here
      const distance: number = Math.abs(centre(last) - centre(word))
      if(distance <= bestDistance) {
        best = row
        bestDistance = distance
      }
    }
    if(best) best.push(word)
    else rows.push([word])
  }

  return rows
    .sort((a: IOcrWord[], b: IOcrWord[]) => centre(a[0]) - centre(b[0]))
    .map((row: IOcrWord[]) => row.map((word: IOcrWord) => word.text).join(' '))
}
