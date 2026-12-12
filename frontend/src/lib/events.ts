import type { ClassName, DetectionEvent } from '../types/api'
import { timestamp } from './format'

export type ClassFilter = 'semua' | ClassName

export function sortNewestFirst(events: DetectionEvent[]): DetectionEvent[] {
  return [...events].sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at))
}

export function filterEvents(events: DetectionEvent[], cameraId: string | null, cls: ClassFilter): DetectionEvent[] {
  return events.filter(
    (event) => (cameraId === null || String(event.camera_id) === cameraId) && (cls === 'semua' || event.cls === cls),
  )
}

export function mergeEvent(events: DetectionEvent[], incoming: DetectionEvent): DetectionEvent[] {
  if (events.some((event) => String(event.id) === String(incoming.id))) return events
  return [incoming, ...events]
}
