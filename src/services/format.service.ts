const pad = (n: number): string => String(n).padStart(2, '0')

// '31:10' -> 1870, '1:02:03' -> 3723
export const parseTime = (text: string): number|null => {
  if(!/^\d{1,2}(:\d{2}){1,2}$/.test(text)) return null
  return text.split(':').reduce((sum: number, part: number|string) => sum * 60 + Number(part), 0)
}

// '3,90' -> 3.9, '–' or '' -> null, garbage -> NaN
export const parseValue = (input: string, time: boolean): number|null => {
  const text: string = input.trim()
  if(text === '' || /^[–—\-_]+$/.test(text)) return null
  if(time) return parseTime(text) ?? NaN
  if(!/^\d+([.,]\d+)?$/.test(text)) return NaN
  return Number(text.replace(',', '.'))
}

// 1870 -> '31:10', 3723 -> '1:02:03'
export const formatTime = (seconds: number): string => {
  const s: number = Math.round(seconds)
  const h: number = Math.floor(s / 3600)
  const m: number = Math.floor(s % 3600 / 60)
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
}

// German display: 3.9 -> '3,9', null -> '–'
export const formatValue = (value: number|null|undefined, time: boolean): string => {
  if(value === null || value === undefined) return '–'
  if(time) return formatTime(value)
  return String(value).replace('.', ',')
}

// value for an input field: null -> ''
export const toInput = (value: number|null|undefined, time: boolean): string => {
  return value === null || value === undefined ? '' : formatValue(value, time)
}

// iso -> '18.12.2026 09:30'
export const formatDate = (iso: string): string => {
  const d: Date = new Date(iso)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// iso -> 'YYYY-MM-DDTHH:mm' in local time for <input type="datetime-local">
export const toLocalInput = (iso: string): string => {
  const d: Date = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
