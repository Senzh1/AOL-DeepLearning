import { STATUS_GLYPH, STATUS_LABEL, STATUS_TEXT } from '../lib/violations'
import type { ViolationStatusLabelProps } from '../types/ui'
import { StatusGlyph } from './StatusGlyph'

export function ViolationStatusLabel({ status }: ViolationStatusLabelProps) {
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap ${STATUS_TEXT[status]}`}>
      <StatusGlyph shape={STATUS_GLYPH[status]} />
      {STATUS_LABEL[status]}
    </span>
  )
}
