import { describe, expect, it } from 'vitest'
import { IDENTITY, MAX_SCALE, clampOffset, panBy, zoomAt, zoomPercent } from './zoom'

describe('zoom helpers', () => {
  it('zooms toward the focus point and keeps the image inside the frame', () => {
    const zoomed = zoomAt(IDENTITY, 2, { x: 100, y: 50 }, 800, 450)
    expect(zoomed).toEqual({ scale: 2, x: -100, y: -50 })
    expect(zoomPercent(zoomed)).toBe('200%')
  })

  it('caps the scale and snaps back to identity at the minimum', () => {
    expect(zoomAt(IDENTITY, 99, { x: 0, y: 0 }, 800, 450).scale).toBe(MAX_SCALE)
    expect(zoomAt({ scale: 2, x: 40, y: 10 }, 0.5, { x: 0, y: 0 }, 800, 450)).toEqual(IDENTITY)
  })

  it('limits panning to the zoomed overflow', () => {
    expect(clampOffset({ scale: 2, x: 900, y: -900 }, 800, 450)).toEqual({ scale: 2, x: 400, y: -225 })
    expect(panBy(IDENTITY, 50, 50, 800, 450)).toEqual(IDENTITY)
  })
})
