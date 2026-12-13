import type { Level } from '../types/api'

export const LEVEL_LABEL: Record<Level, string> = {
  aman: 'Aman',
  waspada: 'Waspada',
  pelanggaran: 'Pelanggaran',
}

export const LEVEL_TEXT: Record<Level, string> = {
  aman: 'text-aman-700',
  waspada: 'text-waspada-700',
  pelanggaran: 'text-alarm-700',
}

export const LEVEL_FRAME: Record<Level, string> = {
  aman: 'border-line',
  waspada: 'border-waspada-500',
  pelanggaran: 'border-alarm-500 animate-alarm-pulse',
}

export function isLevel(value: unknown): value is Level {
  return value === 'aman' || value === 'waspada' || value === 'pelanggaran'
}

export function toLevel(value: unknown): Level {
  return isLevel(value) ? value : 'aman'
}
