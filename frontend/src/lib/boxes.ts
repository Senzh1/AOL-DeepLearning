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

export function containedSize(natural: Size, container: Size): Size {
  if (natural.width <= 0 || natural.height <= 0) return { width: 0, height: 0 }
  const ratio = Math.min(container.width / natural.width, container.height / natural.height)
  return { width: natural.width * ratio, height: natural.height * ratio }
}

export const CLASS_LABEL: Record<ClassName, string> = {
  smoke: 'Asap',
  fire: 'Api',
}

export const CLASS_COLOR: Record<ClassName, string> = {
  smoke: '#475569',
  fire: '#b91c1c',
}

export function formatConfidence(conf: number): string {
  const pct = Math.round(Math.min(Math.max(conf, 0), 1) * 100)
  return `${pct}%`
}

export function detectionLabel(detection: Pick<Detection, 'name' | 'conf'>): string {
  return `${CLASS_LABEL[detection.name] ?? detection.name} ${formatConfidence(detection.conf)}`
}

export function labelPosition(rect: Rect, labelHeight: number): { x: number; y: number } {
  const above = rect.y - labelHeight
  return { x: rect.x, y: above >= 0 ? above : rect.y }
}
