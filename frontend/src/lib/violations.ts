import type { ToastInput } from '../context/toast-context'
import type { Violation, ViolationStatus } from '../types/api'
import type { GlyphShape } from '../types/ui'

export const VIOLATION_STATUSES: ViolationStatus[] = ['baru', 'valid', 'ditolak']

export const STATUS_LABEL: Record<ViolationStatus, string> = {
  baru: 'Menunggu verifikasi',
  valid: 'Sah',
  ditolak: 'Ditolak',
}

export const STATUS_TEXT: Record<ViolationStatus, string> = {
  baru: 'text-waspada-strong',
  valid: 'text-alarm-strong',
  ditolak: 'text-muted',
}

export const STATUS_GLYPH: Record<ViolationStatus, GlyphShape> = {
  baru: 'diamond',
  valid: 'square',
  ditolak: 'dash',
}

export function isViolationStatus(value: unknown): value is ViolationStatus {
  return value === 'baru' || value === 'valid' || value === 'ditolak'
}

export function normalizePlate(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trimStart()
}

const PLATE_PATTERN = /^[A-Z]{1,2} ?\d{1,4} ?[A-Z]{0,3}$/

export function validatePlate(value: string): string | null {
  const plate = normalizePlate(value).trim()
  if (plate === '') return 'Nomor polisi wajib diisi sebelum tilang disahkan.'
  if (!PLATE_PATTERN.test(plate)) return 'Format nomor polisi tidak dikenali. Contoh: B 1234 XYZ.'
  return null
}

export function formatPlate(value: string): string {
  const compact = normalizePlate(value).replace(/ /g, '')
  const match = /^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/.exec(compact)
  if (!match) return normalizePlate(value).trim()
  return [match[1], match[2], match[3]].filter(Boolean).join(' ')
}

export function mergeViolation(list: Violation[], incoming: Violation, max = Infinity): Violation[] {
  if (list.some((item) => item.id === incoming.id)) return list
  return [incoming, ...list].slice(0, max)
}

export function replaceViolation(list: Violation[], updated: Violation): Violation[] {
  return list.map((item) => (item.id === updated.id ? updated : item))
}

export function pageRange(offset: number, count: number, total: number): string {
  if (total === 0 || count === 0) return `0 dari ${total}`
  return `${offset + 1} sampai ${offset + count} dari ${total}`
}

export function savedToast(status: ViolationStatus, plate: string | null): ToastInput {
  if (status === 'valid') return { tone: 'success', title: 'Pelanggaran disahkan', description: `Tilang untuk ${plate} siap diproses.` }
  if (status === 'ditolak') return { tone: 'info', title: 'Deteksi ditolak', description: 'Catatan ini tidak akan diproses menjadi tilang.' }
  return { tone: 'info', title: 'Dikembalikan ke antrean verifikasi' }
}
