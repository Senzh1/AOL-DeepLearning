import { STATUS_GLYPH, STATUS_LABEL, STATUS_TEXT } from '../lib/violations'
import type { ViolationStatus } from '../types/api'

export function ViolationStatusLabel({ status }: { status: ViolationStatus }) {
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap ${STATUS_TEXT[status]}`}>
      <span className={`inline-block shrink-0 ${STATUS_GLYPH[status]}`} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  )
}
