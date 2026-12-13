import { LEVEL_LABEL, LEVEL_TEXT } from '../lib/levels'
import type { Level } from '../types/api'

const glyph: Record<Level, string> = {
  aman: 'h-2.5 w-2.5 bg-aman-500',
  waspada: 'h-2.5 w-2.5 rotate-45 bg-waspada-500',
  pelanggaran: 'h-3 w-3 rounded-full border-[3px] border-alarm-500',
}

export function LevelIndicator({ level, size = 'md' }: { level: Level; size?: 'md' | 'lg' }) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-semibold ${LEVEL_TEXT[level]} ${size === 'lg' ? 'text-base' : 'text-sm'}`}
    >
      <span className={`inline-block shrink-0 ${glyph[level]}`} aria-hidden="true" />
      {LEVEL_LABEL[level]}
    </span>
  )
}
