import type { ArtProps } from '../types/ui'

export function RiderArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 190 170" className={className} aria-hidden="true">
      <circle cx="42" cy="140" r="25" fill="#1d1638" />
      <circle cx="42" cy="140" r="12" fill="#cfc6f5" />
      <circle cx="152" cy="140" r="25" fill="#1d1638" />
      <circle cx="152" cy="140" r="12" fill="#cfc6f5" />
      <path d="M128 70h14l14 62-10 4Z" fill="#cfc6f5" />
      <path d="M14 116c2-14 14-22 30-22h40c8 0 10 6 12 14l4 14h22l8-40c12 2 20 12 22 28-14 2-22 12-24 28H72c-2-18-14-28-30-28-10 0-18 4-24 10Z" fill="#ff5d73" />
      <path d="M100 122h22l-3 16H96Z" fill="#c93a54" />
      <path d="M34 90h54c4 0 6 3 5 7H30c-1-4 1-7 4-7Z" fill="#1d1638" />
      <path d="M118 60h24c3 0 5 2 5 5s-2 5-5 5h-20Z" fill="#1d1638" />
      <path d="M58 90c-2-24 4-42 20-46 12-2 20 6 22 18l4 20-26 12Z" fill="#ffc93c" />
      <path d="M88 56l34 10-2 9-38-6Z" fill="#f2a81d" />
      <path d="M62 84h34c10 0 14 6 14 14v28h-14v-22l-34-4Z" fill="#26407a" />
      <path d="M94 122h22c4 0 6 3 6 7H94Z" fill="#1d1638" />
      <path d="M62 28C62 12 74 2 90 2c15 0 25 10 25 24 0 12-6 22-18 22H80c-12 0-18-8-18-20Z" fill="#ffffff" />
      <path d="M90 18c8-2 16-2 25 1 1 8-1 14-5 19l-18-2c-4-6-5-12-2-18Z" fill="#1d1638" />
      <path d="M95 21c5-1 10-1 16 1v5c-6-2-11-2-16-1Z" fill="#6fd3ff" />
    </svg>
  )
}
