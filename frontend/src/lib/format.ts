const dateTime = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

const timeOnly = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function toDate(value: string | number): Date | null {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateTime(value: string | number | null | undefined): string {
  if (value == null) return '-'
  const date = toDate(value)
  return date ? dateTime.format(date) : String(value)
}

export function formatTime(value: string | number | null | undefined): string {
  if (value == null) return '-'
  const date = toDate(value)
  return date ? timeOnly.format(date) : String(value)
}

export function formatFps(fps: number): string {
  return Number.isFinite(fps) ? fps.toFixed(1) : '0.0'
}

export function timestamp(value: string): number {
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

const clock = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZoneName: 'short',
})

const day = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const shortDate = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
})

export function formatClock(date: Date): string {
  return clock.format(date)
}

export function formatDay(date: Date): string {
  return day.format(date)
}

export function formatShortDate(value: string | number | null | undefined): string {
  if (value == null) return '-'
  const date = toDate(value)
  return date ? shortDate.format(date) : String(value)
}

export function formatAge(value: string | number | null | undefined, now: number): string {
  if (value == null) return 'belum ada frame'
  const date = toDate(value)
  if (!date) return String(value)
  const seconds = Math.max(0, Math.round((now - date.getTime()) / 1000))
  if (seconds < 5) return 'baru saja'
  if (seconds < 60) return `${seconds} detik lalu`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} menit lalu`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} jam lalu`
  return formatDateTime(value)
}
