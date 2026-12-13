import type { LiveMessage } from '../types/api'

export function backoffDelay(attempt: number, baseMs = 1000, maxMs = 30000): number {
  const safe = Math.max(0, attempt)
  return Math.min(maxMs, baseMs * 2 ** safe)
}

export function parseLiveMessage(raw: unknown): LiveMessage | null {
  if (typeof raw !== 'string') return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null
  const record = data as Record<string, unknown>
  if (record.type === 'status' && record.camera_id != null) return data as LiveMessage
  if (record.type === 'violation' && record.violation && typeof record.violation === 'object') {
    const violation = record.violation as Record<string, unknown>
    if (violation.id != null && violation.camera_id != null) return data as LiveMessage
  }
  return null
}
