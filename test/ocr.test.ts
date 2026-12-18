import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import sharp from 'sharp'
import { preprocess } from '../src/services/preprocess.service.ts'
import type { IRgba } from '../src/services/preprocess.service.ts'
import * as ocrService from '../src/services/ocr.service.ts'
import type { IOcrEngine } from '../src/services/ocr.service.ts'
import { parse } from '../src/services/parser.service.ts'
import type { IParseResult } from '../src/services/parser.service.ts'
import { merge } from '../src/services/merge.service.ts'
import { COL_KEYS } from '../src/models/workout.model.ts'
import type { ICols, MetricKey } from '../src/models/workout.model.ts'

const ROOT: string = 'test/fixtures/photos'
// decision gate result 2026-12-18: 81 % of Gesamt values; this guards against regressions
const MIN_TOTAL_SCORE: number = 0.8

// same steps as ocrService.toCanvas, with sharp instead of a canvas
const toPng = async(path: string): Promise<Uint8Array> => {
  const edge: number = ocrService.LONG_EDGE
  const { data, info } = await sharp(path).rotate().resize({ width: edge, height: edge, fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const image: IRgba = preprocess({ data: new Uint8ClampedArray(data), width: info.width, height: info.height })
  return await sharp(Buffer.from(image.data), { raw: { width: image.width, height: image.height, channels: 4 } }).png().toBuffer()
}

describe.skipIf(!existsSync(ROOT))('ocr on fixture photos', () => {
  for(const set of existsSync(ROOT) ? readdirSync(ROOT) : []) {
    it(set, async() => {
      const dir: string = `${ROOT}/${set}`
      const expected: Partial<Record<MetricKey, ICols>> = JSON.parse(readFileSync(`${dir}/expected.json`, 'utf8')).metrics
      const engine: IOcrEngine = ocrService.createTesseract({ langPath: `${process.cwd()}/node_modules/@tesseract.js-data/eng/4.0.0_best_int` })
      const results: IParseResult[] = []
      for(const photo of readdirSync(dir).filter((f: string) => f.endsWith('.jpg')).sort()) {
        results.push(parse(ocrService.wordsToLines(await engine.recognize(await toPng(`${dir}/${photo}`)))))
      }
      await engine.terminate()

      const got: IParseResult = merge(results)
      let totals: number = 0
      let all: number = 0
      const diffs: string[] = []
      for(const [key, cols] of Object.entries(expected) as [MetricKey, ICols][]) {
        for(const col of COL_KEYS) {
          const value: number|null = got.metrics[key]?.[col] ?? null
          if(value === cols[col]) {
            all++
            if(col === 'total') totals++
          } else diffs.push(`${key}.${col}: ${value} (erwartet ${cols[col]})`)
        }
      }
      const count: number = Object.keys(expected).length
      console.log(`${set}: Gesamt ${totals}/${count}, alle ${all}/${count * 4}\n${diffs.join('\n')}`)
      expect(totals / count).toBeGreaterThanOrEqual(MIN_TOTAL_SCORE)
    }, 300_000)
  }
})
