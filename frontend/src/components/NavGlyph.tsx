import type { NavGlyphProps } from '../types/ui'

export function NavGlyph({ to }: NavGlyphProps) {
  const common = { width: 20, height: 20, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true }
  if (to === '/pelanggaran') {
    return (
      <svg {...common}>
        <path d="M4 5h12M4 10h12M4 15h7" strokeLinecap="round" />
      </svg>
    )
  }
  if (to === '/statistik') {
    return (
      <svg {...common}>
        <path d="M4 16V9M10 16V4M16 16v-5" strokeLinecap="round" />
      </svg>
    )
  }
  if (to === '/uji') {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="14" height="12" rx="1.5" />
        <path d="m3.5 14 4-4 3 3 2-2 4 4" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="2.5" y="5" width="11" height="9" rx="1.5" />
      <path d="m13.5 8.5 4-2v7l-4-2" strokeLinejoin="round" />
    </svg>
  )
}
