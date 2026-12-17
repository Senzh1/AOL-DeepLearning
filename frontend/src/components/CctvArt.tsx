import type { ArtProps } from '../types/ui'

export function CctvArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 180 150" className={className} aria-hidden="true">
      <path d="M150 20h16v130h-16Z" fill="#d7e6ee" />
      <path d="M158 20h8v130h-8Z" fill="#a9c2cf" />
      <path d="M104 74h14v28h36v14h-40c-6 0-10-4-10-10Z" fill="#a9c2cf" />
      <path d="M30 34 140 14c5-1 9 2 10 7l5 28c1 5-2 9-7 10L38 80c-5 1-9-2-10-7l-5-28c-1-5 2-10 7-11Z" fill="#ffffff" />
      <path d="m26 60 127-23 2 12c1 5-2 9-7 10L38 80c-5 1-9-2-10-7Z" fill="#d7e6ee" />
      <path d="M18 24 136 3c6-1 11 2 12 8l1 6L14 42l-2-8c-1-5 2-9 6-10Z" fill="#ffc93c" />
      <circle cx="40" cy="58" r="21" fill="#16324f" />
      <circle cx="40" cy="58" r="13" fill="#2c6ea3" />
      <circle cx="35" cy="53" r="5" fill="#bfeaff" />
      <circle cx="126" cy="38" r="5" fill="#ff5d73" />
    </svg>
  )
}
