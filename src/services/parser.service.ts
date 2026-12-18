import { METRICS } from '../models/metrics.ts'
import type { IMetric } from '../models/metrics.ts'
import type { ColKey, ICols, MetricKey } from '../models/workout.model.ts'
import type IFlag from '../models/flag.model.ts'
import { UNCLEAR } from '../models/flag.model.ts'
import { parseTime } from './format.service.ts'

export interface IParseResult { metrics: Partial<Record<MetricKey, ICols>>, flags: IFlag[] }

interface ILabel { metric: IMetric, text: string }
interface IToken { value: number|null, time: boolean, raw: string }

const UNITS: string[] = ['km', 'kmh', 'w', 'kcal', 'bpm', 'umin', 'minuten', 'watt']
const SWAPS: Record<string, string> = { O: '0', o: '0', D: '0', l: '1', I: '1', '|': '1', i: '1', S: '5', s: '5', B: '8', Z: '2' }

export const normalise = (text: string): string => text
  .toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z]/g, '')

export const levenshtein = (a: string, b: string): number => {
  let prev: number[] = Array.from({ length: b.length + 1 }, (_v: unknown, i: number) => i)
  for(let i: number = 1; i <= a.length; i++) {
    const row: number[] = [i]
    for(let j: number = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = row
  }
  return prev[b.length]
}

const TABLE_LABELS: ILabel[] = METRICS.flatMap((metric: IMetric) => metric.labels.map((label: string) => ({ metric, text: normalise(label) })))
const SUMMARY_LABELS: ILabel[] = METRICS.flatMap((metric: IMetric) => metric.summaryLabels.map((label: string) => ({ metric, text: normalise(label) })))

// best label within the allowed distance that clearly beats the runner-up
const matchLabel = (text: string, labels: ILabel[]): IMetric|null => {
  if(text.length < 3) return null
  const ranked: { metric: IMetric, distance: number }[] = labels
    .map((label: ILabel) => ({ metric: label.metric, distance: levenshtein(text, label.text), length: label.text.length }))
    .filter((r: { distance: number, length: number }) => r.distance <= Math.max(3, Math.floor(r.length * 0.15)))
    .sort((a: { distance: number }, b: { distance: number }) => a.distance - b.distance)
  if(ranked.length === 0) return null
  if(ranked.length > 1 && ranked[1].distance === ranked[0].distance && ranked[1].metric !== ranked[0].metric) return null
  return ranked[0].metric
}

// a value-like token or null if the token is not a value
const readToken = (raw: string): IToken|null => {
  if(/^[–—\-_]+$/.test(raw)) return { value: null, time: false, raw }
  if(raw === 'O' || raw === 'o') return { value: 0, time: false, raw: '0' } // lone zero read as a letter
  let text: string = raw.replace(/[()[\]'"‘’`]/g, '')
  const digits: number = (text.match(/\d/g) ?? []).length
  if(digits === 0 || digits * 2 < text.replace(/[.,:]/g, '').length) return null
  text = text.replace(/[OoDlI|iSsBZ]/g, (c: string) => SWAPS[c]).replace(/[.,:]+$/, '')
  if(/^\d+([.,]\d+)?$/.test(text)) return { value: Number(text.replace(',', '.')), time: false, raw: text }
  const seconds: number|null = parseTime(text)
  if(seconds !== null) return { value: seconds, time: true, raw: text }
  return null
}

// '131' for a one-decimal metric was '13.1' with the point lost
const restoreDecimals = (token: IToken, metric: IMetric): number|null => {
  if(token.value === null || token.time || metric.decimals === 0 || !Number.isInteger(token.value)) return token.value
  if(token.raw.replace(/\D/g, '').length <= metric.decimals || /[.,]/.test(token.raw)) return token.value
  return Number((token.value / 10 ** metric.decimals).toFixed(metric.decimals))
}

const isUnit = (token: string): boolean => UNITS.includes(normalise(token)) && !/\d/.test(token)

const splitLine = (line: string): { label: string, values: IToken[] } => {
  const tokens: string[] = line.split(/\s+/).filter((t: string) => t !== '')
  const first: number = tokens.findIndex((t: string) => readToken(t) !== null)
  if(first === -1) return { label: line, values: [] }
  const values: IToken[] = tokens.slice(first)
    .filter((t: string) => !isUnit(t))
    .map(readToken)
    .filter((t: IToken|null): t is IToken => t !== null)
  return { label: tokens.slice(0, first).join(' '), values }
}

const labelText = (label: string): string => normalise(label.replace(/\([^)]*\)?/g, ''))

const emptyCols = (): ICols => ({ warmup: null, training: null, cooldown: null, total: null })

// finds summary tile labels in one line, left to right, using 1–2 word windows
const findSummaryLabels = (line: string): IMetric[] => {
  const words: string[] = line.split(/\s+/).filter((w: string) => normalise(w) !== '')
  const found: IMetric[] = []
  for(let i: number = 0; i < words.length; i++) {
    const two: IMetric|null = i + 1 < words.length ? matchLabel(normalise(words[i] + words[i + 1]), SUMMARY_LABELS) : null
    if(two) {
      found.push(two)
      i++
      continue
    }
    const one: IMetric|null = matchLabel(normalise(words[i]), SUMMARY_LABELS)
    if(one) found.push(one)
  }
  return found
}

// one photo's text rows -> metrics + flags
export const parse = (lines: string[]): IParseResult => {
  const metrics: Partial<Record<MetricKey, ICols>> = {}
  const flags: IFlag[] = []
  let previousLabel: string = ''

  for(let i: number = 0; i < lines.length; i++) {
    const { label, values } = splitLine(lines[i])

    if(values.length === 0) {
      const summary: IMetric[] = findSummaryLabels(lines[i])
      if(summary.length >= 2 && i + 1 < lines.length) {
        const next: IToken[] = splitLine(lines[i + 1]).values.filter((t: IToken) => t.value !== null)
        summary.slice(0, next.length).forEach((metric: IMetric, j: number) => {
          metrics[metric.key] ??= emptyCols()
          metrics[metric.key]!.total = next[j].value
        })
        if(next.length !== summary.length) summary.forEach((metric: IMetric) => flags.push({ metric: metric.key, col: 'total', msg: 'Übersicht unklar' }))
        i++
      }
      previousLabel = label
      continue
    }

    // wrapped labels: values sit next to the second half of the label
    const metric: IMetric|null = matchLabel(labelText(label), TABLE_LABELS)
      ?? matchLabel(labelText(previousLabel + label), TABLE_LABELS)
    previousLabel = label
    if(!metric || metrics[metric.key]) continue

    const cols: ICols = emptyCols()
    const keys: ColKey[] = values.length >= 4 ? ['warmup', 'training', 'cooldown', 'total'] : ['total']
    values.slice(-keys.length).forEach((token: IToken, j: number) => {
      // a time where a number belongs (or the other way round) is an ocr error
      const fits: boolean = token.value === null || token.time === metric.time || token.value === 0
      cols[keys[j]] = fits ? restoreDecimals(token, metric) : null
      if(!fits) flags.push({ metric: metric.key, col: keys[j], msg: 'Wert unleserlich' })
    })
    if(values.length !== 4) flags.push({ metric: metric.key, msg: UNCLEAR })
    metrics[metric.key] = cols
  }

  return { metrics, flags }
}
