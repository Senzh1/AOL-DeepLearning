import type { GlyphShape, StatusGlyphProps } from '../types/ui'

const shapes: Record<GlyphShape, string> = {
  square: 'h-2.5 w-2.5 bg-current',
  diamond: 'h-2 w-2 rotate-45 bg-current',
  ring: 'h-3 w-3 rounded-full border-[3px] border-current',
  dash: 'h-0.5 w-3 bg-current',
}

export function StatusGlyph({ shape, className = '', pulsing = false }: StatusGlyphProps) {
  return (
    <span
      className={`inline-block shrink-0 ${shapes[shape]} ${pulsing ? 'animate-alarm-beat' : ''} ${className}`}
      aria-hidden="true"
    />
  )
}
