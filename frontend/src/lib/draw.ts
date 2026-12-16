import type { Detection } from '../types/api'
import { COLORS, detectionLabel, detectionStyle, labelPosition, scaleBox, toBox, type Rect, type Size } from './boxes'

const FONT_SIZE = 12
const PAD_X = 6
const LABEL_HEIGHT = FONT_SIZE + 8
const DASH = [6, 4]

function drawLabel(ctx: CanvasRenderingContext2D, text: string, rect: Rect, color: string, target: Size) {
  const textWidth = ctx.measureText(text).width + PAD_X * 2
  const pos = labelPosition(rect, LABEL_HEIGHT)
  const x = Math.min(pos.x, Math.max(target.width - textWidth, 0))
  ctx.fillStyle = color
  ctx.fillRect(x, pos.y, textWidth, LABEL_HEIGHT)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(text, x + PAD_X, pos.y + LABEL_HEIGHT / 2)
}

export interface PaintOptions {
  pixelRatio?: number
  motorcycles?: number[][]
  violationsOnly?: boolean
}

export function drawDetections(
  ctx: CanvasRenderingContext2D,
  detections: Detection[],
  source: Size,
  target: Size,
  pixelRatio = 1,
  motorcycles: number[][] = [],
): void {
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  ctx.clearRect(0, 0, target.width, target.height)
  paintDetections(ctx, detections, source, target, { pixelRatio, motorcycles })
}

export function paintDetections(
  ctx: CanvasRenderingContext2D,
  detections: Detection[],
  source: Size,
  target: Size,
  { pixelRatio = 1, motorcycles = [], violationsOnly = false }: PaintOptions = {},
): void {
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  ctx.font = `500 ${FONT_SIZE}px "IBM Plex Sans", system-ui, sans-serif`
  ctx.textBaseline = 'middle'

  for (const values of motorcycles) {
    const box = toBox(values)
    if (!box) continue
    const rect = scaleBox(box, source, target)
    ctx.lineWidth = 1.5
    ctx.strokeStyle = COLORS.motorcycle
    ctx.setLineDash([])
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)
  }

  for (const detection of detections) {
    const rect = scaleBox(detection.box, source, target)
    const style = detectionStyle(detection)
    ctx.lineWidth = 2
    ctx.strokeStyle = style.color
    ctx.setLineDash(style.dashed ? DASH : [])
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)
    ctx.setLineDash([])
    if (violationsOnly && detection.name === 'helm') continue
    drawLabel(ctx, detectionLabel(detection), rect, style.color, target)
  }
}
