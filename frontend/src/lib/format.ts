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
