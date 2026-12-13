import type { Level } from '../types/api'
import type { GlyphShape, Surface } from '../types/ui'

export const LEVEL_LABEL: Record<Level, string> = {
  aman: 'Aman',
  waspada: 'Waspada',
  pelanggaran: 'Pelanggaran',
}

export const LEVEL_GLYPH: Record<Level, GlyphShape> = {
  aman: 'square',
  waspada: 'diamond',
  pelanggaran: 'ring',
}

export const LEVEL_TEXT: Record<Surface, Record<Level, string>> = {
  light: {
    aman: 'text-aman-strong',
    waspada: 'text-waspada-strong',
    pelanggaran: 'text-alarm-strong',
  },
  dark: {
    aman: 'text-aman-bright',
    waspada: 'text-waspada-bright',
    pelanggaran: 'text-alarm-bright',
  },
}

export const LEVEL_ORDER: Record<Level, number> = {
  pelanggaran: 0,
  waspada: 1,
  aman: 2,
}

export function isLevel(value: unknown): value is Level {
  return value === 'aman' || value === 'waspada' || value === 'pelanggaran'
}

export function toLevel(value: unknown): Level {
  return isLevel(value) ? value : 'aman'
}
