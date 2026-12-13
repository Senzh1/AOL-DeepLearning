import { describe, expect, it, vi } from 'vitest'
import type { Detection } from '../types/api'
import {
  COLORS,
  containedSize,
  detectionKind,
  detectionLabel,
  detectionStyle,
  formatConfidence,
  labelPosition,
  scaleBox,
  scaleFactor,
  sortDetections,
  toBox,
} from './boxes'
import { drawDetections } from './draw'

const helm: Detection = { cls: 0, name: 'helm', conf: 0.7, box: [0, 100, 200, 300], rider: true }
const violator: Detection = { cls: 1, name: 'no_helm', conf: 0.95, box: [400, 400, 600, 500], rider: true }
const bystander: Detection = { cls: 1, name: 'no_helm', conf: 0.6, box: [700, 0, 800, 100], rider: false }

describe('scaleFactor', () => {
  it('computes independent x and y factors', () => {
    expect(scaleFactor({ width: 1280, height: 720 }, { width: 640, height: 360 })).toEqual({ sx: 0.5, sy: 0.5 })
    expect(scaleFactor({ width: 100, height: 200 }, { width: 300, height: 100 })).toEqual({ sx: 3, sy: 0.5 })
  })

  it('returns zero for an empty source', () => {
    expect(scaleFactor({ width: 0, height: 10 }, { width: 10, height: 10 })).toEqual({ sx: 0, sy: 0 })
  })
})

describe('scaleBox', () => {
  it('maps model coordinates to display coordinates', () => {
    const rect = scaleBox([100, 50, 300, 250], { width: 1000, height: 500 }, { width: 500, height: 250 })
    expect(rect).toEqual({ x: 50, y: 25, width: 100, height: 100 })
  })

  it('upscales for small source images', () => {
    const rect = scaleBox([10, 10, 20, 30], { width: 100, height: 100 }, { width: 400, height: 200 })
    expect(rect).toEqual({ x: 40, y: 20, width: 40, height: 40 })
  })

  it('clamps boxes that leave the image and normalizes swapped corners', () => {
    const rect = scaleBox([120, 80, -10, -20], { width: 100, height: 50 }, { width: 200, height: 100 })
    expect(rect).toEqual({ x: 0, y: 0, width: 200, height: 100 })
  })
})

describe('toBox', () => {
  it('accepts four finite numbers and rejects the rest', () => {
    expect(toBox([1, 2, 3, 4])).toEqual([1, 2, 3, 4])
    expect(toBox([1, 2, 3, 4, 0.9])).toEqual([1, 2, 3, 4])
    expect(toBox([1, 2, 3])).toBeNull()
    expect(toBox([1, Number.NaN, 3, 4])).toBeNull()
  })
})

describe('containedSize', () => {
  it('fits inside the container keeping aspect ratio', () => {
    expect(containedSize({ width: 1920, height: 1080 }, { width: 960, height: 960 })).toEqual({ width: 960, height: 540 })
    expect(containedSize({ width: 500, height: 1000 }, { width: 800, height: 400 })).toEqual({ width: 200, height: 400 })
  })
})

describe('detection kinds and labels', () => {
  it('classifies helm, rider violations and bystanders', () => {
    expect(detectionKind(helm)).toBe('helm')
    expect(detectionKind({ ...helm, rider: false })).toBe('helm')
    expect(detectionKind(violator)).toBe('pelanggaran')
    expect(detectionKind(bystander)).toBe('bukan_pengendara')
  })

  it('styles helm green, violations red and bystanders grey dashed', () => {
    expect(detectionStyle(helm)).toEqual({ color: COLORS.helm, dashed: false, title: 'Helm' })
    expect(detectionStyle(violator)).toEqual({ color: COLORS.violation, dashed: false, title: 'Tanpa helm' })
    expect(detectionStyle(bystander)).toEqual({ color: COLORS.bystander, dashed: true, title: 'Bukan pengendara' })
  })

  it('formats confidence as a rounded percentage', () => {
    expect(formatConfidence(0.876)).toBe('88%')
    expect(formatConfidence(1.4)).toBe('100%')
    expect(formatConfidence(-1)).toBe('0%')
  })

  it('uses Indonesian labels', () => {
    expect(detectionLabel(helm)).toBe('Helm 70%')
    expect(detectionLabel(violator)).toBe('Tanpa helm 95%')
    expect(detectionLabel(bystander)).toBe('Bukan pengendara 60%')
  })

  it('lists violations first, then helm, then bystanders', () => {
    const weaker = { ...violator, conf: 0.5 }
    expect(sortDetections([bystander, helm, weaker, violator])).toEqual([violator, weaker, helm, bystander])
  })

  it('puts labels above the box unless there is no room', () => {
    expect(labelPosition({ x: 10, y: 40, width: 5, height: 5 }, 20)).toEqual({ x: 10, y: 20 })
    expect(labelPosition({ x: 10, y: 5, width: 5, height: 5 }, 20)).toEqual({ x: 10, y: 5 })
  })
})

function mockContext() {
  const ctx = {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    strokeRect: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 40 })),
    setLineDash: vi.fn(),
    font: '',
    textBaseline: '',
    lineWidth: 0,
    strokeStyle: '',
    fillStyle: '',
  }
  const strokes: Array<{ style: string; dash: number[] }> = []
  let dash: number[] = []
  ctx.setLineDash.mockImplementation((value: number[]) => {
    dash = value
  })
  ctx.strokeRect.mockImplementation(() => {
    strokes.push({ style: ctx.strokeStyle, dash })
  })
  return { ctx, strokes }
}

describe('drawDetections', () => {
  it('strokes each scaled box with its style and writes its label', () => {
    const { ctx, strokes } = mockContext()
    drawDetections(
      ctx as unknown as CanvasRenderingContext2D,
      [helm, violator, bystander],
      { width: 800, height: 600 },
      { width: 400, height: 300 },
      2,
    )
    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 400, 300)
    expect(ctx.strokeRect).toHaveBeenNthCalledWith(1, 0, 50, 100, 100)
    expect(ctx.strokeRect).toHaveBeenNthCalledWith(2, 200, 200, 100, 50)
    expect(ctx.strokeRect).toHaveBeenNthCalledWith(3, 350, 0, 50, 50)
    expect(strokes).toEqual([
      { style: COLORS.helm, dash: [] },
      { style: COLORS.violation, dash: [] },
      { style: COLORS.bystander, dash: [6, 4] },
    ])
    expect(ctx.fillText.mock.calls.map((call) => call[0])).toEqual(['Helm 70%', 'Tanpa helm 95%', 'Bukan pengendara 60%'])
  })

  it('draws motorcycle boxes first without labels and skips malformed ones', () => {
    const { ctx, strokes } = mockContext()
    drawDetections(
      ctx as unknown as CanvasRenderingContext2D,
      [violator],
      { width: 800, height: 600 },
      { width: 800, height: 600 },
      1,
      [[100, 100, 300, 500, 0.9], [1, 2]],
    )
    expect(ctx.strokeRect).toHaveBeenCalledTimes(2)
    expect(ctx.strokeRect).toHaveBeenNthCalledWith(1, 100, 100, 200, 400)
    expect(strokes[0].style).toBe(COLORS.motorcycle)
    expect(ctx.fillText).toHaveBeenCalledTimes(1)
  })
})
