import { describe, expect, it, vi } from 'vitest'
import {
  containedSize,
  detectionLabel,
  formatConfidence,
  labelPosition,
  scaleBox,
  scaleFactor,
} from './boxes'
import { drawDetections } from './draw'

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

describe('containedSize', () => {
  it('fits inside the container keeping aspect ratio', () => {
    expect(containedSize({ width: 1920, height: 1080 }, { width: 960, height: 960 })).toEqual({ width: 960, height: 540 })
    expect(containedSize({ width: 500, height: 1000 }, { width: 800, height: 400 })).toEqual({ width: 200, height: 400 })
  })
})

describe('labels', () => {
  it('formats confidence as a rounded percentage', () => {
    expect(formatConfidence(0.876)).toBe('88%')
    expect(formatConfidence(1.4)).toBe('100%')
    expect(formatConfidence(-1)).toBe('0%')
  })

  it('uses Indonesian class names', () => {
    expect(detectionLabel({ name: 'smoke', conf: 0.5 })).toBe('Asap 50%')
    expect(detectionLabel({ name: 'fire', conf: 0.91 })).toBe('Api 91%')
  })

  it('puts labels above the box unless there is no room', () => {
    expect(labelPosition({ x: 10, y: 40, width: 5, height: 5 }, 20)).toEqual({ x: 10, y: 20 })
    expect(labelPosition({ x: 10, y: 5, width: 5, height: 5 }, 20)).toEqual({ x: 10, y: 5 })
  })
})

describe('drawDetections', () => {
  it('strokes each scaled box and writes its label', () => {
    const ctx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      strokeRect: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      measureText: vi.fn(() => ({ width: 40 })),
      font: '',
      textBaseline: '',
      lineWidth: 0,
      strokeStyle: '',
      fillStyle: '',
    }
    drawDetections(
      ctx as unknown as CanvasRenderingContext2D,
      [
        { cls: 0, name: 'smoke', conf: 0.7, box: [0, 100, 200, 300] },
        { cls: 1, name: 'fire', conf: 0.95, box: [400, 400, 600, 500] },
      ],
      { width: 800, height: 600 },
      { width: 400, height: 300 },
      2,
    )
    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 400, 300)
    expect(ctx.strokeRect).toHaveBeenNthCalledWith(1, 0, 50, 100, 100)
    expect(ctx.strokeRect).toHaveBeenNthCalledWith(2, 200, 200, 100, 50)
    expect(ctx.fillText.mock.calls.map((call) => call[0])).toEqual(['Asap 70%', 'Api 95%'])
  })
})
