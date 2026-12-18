// copies the tesseract worker, wasm cores and language data into public/tesseract so the app works offline
import { cpSync, mkdirSync } from 'node:fs'

const out = 'public/tesseract'
const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz']
]
for(const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
  files.push([`node_modules/tesseract.js-core/tesseract-core-${variant}.wasm.js`, `tesseract-core-${variant}.wasm.js`])
}

mkdirSync(out, { recursive: true })
for(const [from, to] of files) cpSync(from, `${out}/${to}`)
console.log(`copied ${files.length} files to ${out}`)
