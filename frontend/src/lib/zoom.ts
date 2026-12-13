import type { Point, ZoomState } from '../types/ui'

export const MIN_SCALE = 1
export const MAX_SCALE = 5
export const ZOOM_STEP = 1.25
export const IDENTITY: ZoomState = { scale: 1, x: 0, y: 0 }

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

export function clampOffset(state: ZoomState, width: number, height: number): ZoomState {
  const maxX = (width * (state.scale - 1)) / 2
  const maxY = (height * (state.scale - 1)) / 2
  return {
    scale: state.scale,
    x: Math.min(maxX, Math.max(-maxX, state.x)),
    y: Math.min(maxY, Math.max(-maxY, state.y)),
  }
}

export function zoomAt(state: ZoomState, nextScale: number, focus: Point, width: number, height: number): ZoomState {
  const scale = clampScale(nextScale)
  if (scale === MIN_SCALE) return IDENTITY
  const ratio = scale / state.scale
  return clampOffset(
    {
      scale,
      x: focus.x - (focus.x - state.x) * ratio,
      y: focus.y - (focus.y - state.y) * ratio,
    },
    width,
    height,
  )
}

export function panBy(state: ZoomState, dx: number, dy: number, width: number, height: number): ZoomState {
  return clampOffset({ scale: state.scale, x: state.x + dx, y: state.y + dy }, width, height)
}

export function zoomPercent(state: ZoomState): string {
  return `${Math.round(state.scale * 100)}%`
}
