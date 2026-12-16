import type { Box } from '../types/api'

export function iou(a: Box, b: Box): number {
  const width = Math.min(a[2], b[2]) - Math.max(a[0], b[0])
  const height = Math.min(a[3], b[3]) - Math.max(a[1], b[1])
  if (width <= 0 || height <= 0) return 0
  const inter = width * height
  const union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
  return union > 0 ? inter / union : 0
}

export function centerDistance(a: Box, b: Box): number {
  return Math.hypot((a[0] + a[2] - b[0] - b[2]) / 2, (a[1] + a[3] - b[1] - b[3]) / 2)
}

export function evidenceBox(head: Box, width: number, height: number, minWidth = 220, minHeight = 300): Box {
  const [x1, y1, x2, y2] = head
  const w = Math.max(x2 - x1, 1)
  const h = Math.max(y2 - y1, 1)
  const cropW = Math.min(width, Math.max(5 * w, minWidth))
  const cropH = Math.min(height, Math.max(8 * h, minHeight))
  const left = Math.floor(Math.max(0, Math.min(Math.max(0, (x1 + x2) / 2 - cropW / 2), width - cropW)))
  const top = Math.floor(Math.max(0, Math.min(Math.max(0, y1 - 1.5 * h), height - cropH)))
  const right = Math.floor(Math.min(width, left + cropW))
  const bottom = Math.floor(Math.min(height, top + cropH))
  if (right - left < 2 || bottom - top < 2) return [0, 0, width, height]
  return [left, top, right, bottom]
}
