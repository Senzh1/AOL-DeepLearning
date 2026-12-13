import type { Box, ClassName, Detection } from '../types/api'

export interface Size {
  width: number
  height: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export function scaleFactor(source: Size, target: Size): { sx: number; sy: number } {
  if (source.width <= 0 || source.height <= 0) return { sx: 0, sy: 0 }
  return { sx: target.width / source.width, sy: target.height / source.height }
}

export function scaleBox(box: Box, source: Size, target: Size): Rect {
  const { sx, sy } = scaleFactor(source, target)
  const clampX = (v: number) => Math.min(Math.max(v, 0), source.width)
  const clampY = (v: number) => Math.min(Math.max(v, 0), source.height)
  const x1 = clampX(Math.min(box[0], box[2]))
  const x2 = clampX(Math.max(box[0], box[2]))
  const y1 = clampY(Math.min(box[1], box[3]))
  const y2 = clampY(Math.max(box[1], box[3]))
  return { x: x1 * sx, y: y1 * sy, width: (x2 - x1) * sx, height: (y2 - y1) * sy }
}

export function toBox(values: number[]): Box | null {
  if (values.length < 4 || values.slice(0, 4).some((v) => !Number.isFinite(v))) return null
  return [values[0], values[1], values[2], values[3]]
}

export function containedSize(natural: Size, container: Size): Size {
  if (natural.width <= 0 || natural.height <= 0) return { width: 0, height: 0 }
  const ratio = Math.min(container.width / natural.width, container.height / natural.height)
  return { width: natural.width * ratio, height: natural.height * ratio }
}

export const CLASS_LABEL: Record<ClassName, string> = {
  helm: 'Helm',
  no_helm: 'Tanpa helm',
}

export const COLORS = {
  helm: '#1d7a46',
  violation: '#c0261b',
  bystander: '#6b7280',
  motorcycle: '#3f6fa6',
} as const

export type DetectionKind = 'helm' | 'pelanggaran' | 'bukan_pengendara'

export function detectionKind(detection: Pick<Detection, 'name' | 'rider'>): DetectionKind {
  if (detection.name === 'helm') return 'helm'
  return detection.rider ? 'pelanggaran' : 'bukan_pengendara'
}

export interface DetectionStyle {
  color: string
  dashed: boolean
  title: string
}

export const KIND_STYLE: Record<DetectionKind, DetectionStyle> = {
  helm: { color: COLORS.helm, dashed: false, title: 'Helm' },
  pelanggaran: { color: COLORS.violation, dashed: false, title: 'Tanpa helm' },
  bukan_pengendara: { color: COLORS.bystander, dashed: true, title: 'Bukan pengendara' },
}

export function detectionStyle(detection: Pick<Detection, 'name' | 'rider'>): DetectionStyle {
  return KIND_STYLE[detectionKind(detection)]
}

export function formatConfidence(conf: number): string {
  const pct = Math.round(Math.min(Math.max(conf, 0), 1) * 100)
  return `${pct}%`
}

export function detectionLabel(detection: Pick<Detection, 'name' | 'conf' | 'rider'>): string {
  return `${detectionStyle(detection).title} ${formatConfidence(detection.conf)}`
}

export function labelPosition(rect: Rect, labelHeight: number): { x: number; y: number } {
  const above = rect.y - labelHeight
  return { x: rect.x, y: above >= 0 ? above : rect.y }
}

export function sortDetections(detections: Detection[]): Detection[] {
  const order: Record<DetectionKind, number> = { pelanggaran: 0, helm: 1, bukan_pengendara: 2 }
  return [...detections].sort((a, b) => order[detectionKind(a)] - order[detectionKind(b)] || b.conf - a.conf)
}
