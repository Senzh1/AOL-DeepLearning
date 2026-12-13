import type { CameraCount, HourCount } from '../types/api'

export function fillHours(byHour: HourCount[]): HourCount[] {
  const counts = new Array<number>(24).fill(0)
  for (const entry of byHour) {
    if (Number.isInteger(entry.hour) && entry.hour >= 0 && entry.hour < 24) counts[entry.hour] += entry.count
  }
  return counts.map((count, hour) => ({ hour, count }))
}

export function barPercent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0
  return Math.min(100, (value / max) * 100)
}

export function peakHour(byHour: HourCount[]): HourCount | null {
  let best: HourCount | null = null
  for (const entry of byHour) {
    if (entry.count > 0 && (!best || entry.count > best.count)) best = entry
  }
  return best
}

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}.00`
}

export function sortCameras(byCamera: CameraCount[]): CameraCount[] {
  return [...byCamera].sort((a, b) => b.count - a.count || a.camera_name.localeCompare(b.camera_name))
}

export function share(part: number, total: number): string {
  if (total <= 0) return '0%'
  return `${Math.round((part / total) * 100)}%`
}
