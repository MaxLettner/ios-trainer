import { subMonths, subWeeks } from 'date-fns'

export type Range = 'week'|'month'|'quarter'|'all'

export const ROLLING_WINDOW: number = 5

// mean of the last `window` entries, nulls skipped; null only if the window holds no value
export const rollingAverage = (values: (number|null)[], window: number = ROLLING_WINDOW): (number|null)[] => {
  return values.map((_v: number|null, i: number) => {
    const known: number[] = values.slice(Math.max(0, i - window + 1), i + 1).filter((v: number|null): v is number => v !== null)
    if(known.length === 0) return null
    return Number((known.reduce((a: number, b: number) => a + b, 0) / known.length).toFixed(1))
  })
}

// first date inside the range, null for all
export const rangeStart = (range: Range, now: Date = new Date()): Date|null => {
  if(range === 'week') return subWeeks(now, 1)
  if(range === 'month') return subMonths(now, 1)
  if(range === 'quarter') return subMonths(now, 3)
  return null
}
