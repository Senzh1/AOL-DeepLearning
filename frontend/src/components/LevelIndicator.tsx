import { LEVEL_GLYPH, LEVEL_LABEL, LEVEL_TEXT } from '../lib/levels'
import type { LevelIndicatorProps } from '../types/ui'
import { StatusGlyph } from './StatusGlyph'

export function LevelIndicator({ level, surface = 'light' }: LevelIndicatorProps) {
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-semibold ${LEVEL_TEXT[surface][level]}`}>
      <StatusGlyph shape={LEVEL_GLYPH[level]} pulsing={level === 'pelanggaran'} />
      {LEVEL_LABEL[level]}
    </span>
  )
}
