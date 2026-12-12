import type { Detection } from '../types/api'
import { CLASS_COLOR, detectionLabel, labelPosition, scaleBox, type Size } from './boxes'

export function drawDetections(
  ctx: CanvasRenderingContext2D,
  detections: Detection[],
  source: Size,
  target: Size,
  pixelRatio = 1,
): void {
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  ctx.clearRect(0, 0, target.width, target.height)
  const fontSize = 12
  const padX = 6
  const labelHeight = fontSize + 8
  ctx.font = `500 ${fontSize}px "IBM Plex Sans", system-ui, sans-serif`
  ctx.textBaseline = 'middle'
  for (const detection of detections) {
    const rect = scaleBox(detection.box, source, target)
    const color = CLASS_COLOR[detection.name] ?? '#334155'
    ctx.lineWidth = 2
    ctx.strokeStyle = color
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)
    const text = detectionLabel(detection)
    const textWidth = ctx.measureText(text).width + padX * 2
    const pos = labelPosition(rect, labelHeight)
    const x = Math.min(pos.x, Math.max(target.width - textWidth, 0))
    ctx.fillStyle = color
    ctx.fillRect(x, pos.y, textWidth, labelHeight)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(text, x + padX, pos.y + labelHeight / 2)
  }
}
