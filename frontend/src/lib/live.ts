import type { LiveMessage, Violation } from '../types/api'
import type { ViolationBurst } from '../types/ui'
import { formatConfidence } from './boxes'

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

export function nextBurst(previous: ViolationBurst, now: number, windowMs: number): ViolationBurst {
  const count = now < previous.until ? previous.count + 1 : 1
  return { count, until: now + windowMs }
}

export function burstToast(burst: ViolationBurst, latest: Violation): { title: string; description: string } {
  const camera = latest.camera_name || `kamera ${latest.camera_id}`
  if (burst.count <= 1) {
    return {
      title: `Pengendara tanpa helm di ${camera}`,
      description: `Keyakinan ${formatConfidence(latest.conf)}. Sudah masuk antrean verifikasi.`,
    }
  }
  return {
    title: `${burst.count} pelanggaran baru tanpa helm`,
    description: `Terakhir di ${camera}. Semua sudah masuk antrean verifikasi.`,
  }
}
