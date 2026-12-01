const numberFormat = new Intl.NumberFormat('fa-IR')
const relativeFormat = new Intl.RelativeTimeFormat('fa', { numeric: 'auto' })
const dateTimeFormat = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

export function formatDateTime(time: number): string {
  return dateTimeFormat.format(time)
}

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['day', 24 * 60 * 60 * 1000],
  ['hour', 60 * 60 * 1000],
  ['minute', 60 * 1000],
]

/** "۳ روز دیگر", "۵ دقیقه پیش", or "همین حالا" for under a minute. */
export function formatRelative(time: number, now: number): string {
  const diff = time - now
  for (const [unit, size] of UNITS) {
    if (Math.abs(diff) >= size) return relativeFormat.format(Math.round(diff / size), unit)
  }
  return 'همین حالا'
}

/** Duration as m:ss, or h:mm:ss for long sessions, in Persian digits. */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  const text = hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
  return text.replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'.charAt(Number(digit)))
}
