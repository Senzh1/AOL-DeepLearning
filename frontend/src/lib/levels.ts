import type { Level } from '../types/api'

export const LEVEL_LABEL: Record<Level, string> = {
  aman: 'Aman',
  waspada: 'Waspada',
  alarm: 'Alarm',
}

export const LEVEL_TEXT: Record<Level, string> = {
  aman: 'text-aman-700',
  waspada: 'text-waspada-700',
  alarm: 'text-alarm-700',
}

export function isLevel(value: unknown): value is Level {
  return value === 'aman' || value === 'waspada' || value === 'alarm'
}
