import type { ArtProps } from '../types/ui'

export function HelmetArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 160 140" className={className} aria-hidden="true">
      <path d="M18 88C14 42 46 12 86 12c36 0 60 26 60 60 0 8-2 16-6 22l-30 6-8 24c-2 5-6 8-12 8H48C30 132 20 112 18 88Z" fill="#ffc93c" />
      <path d="M18 88C14 42 46 12 86 12c8 0 16 1 23 4C70 18 44 46 46 90c1 18 8 32 20 42H48C30 132 20 112 18 88Z" fill="#f2a81d" />
      <path d="M72 14c8-2 18-2 26 0-10 10-16 24-18 40H62c0-16 4-30 10-40Z" fill="#ffffff" opacity="0.9" />
      <path d="M78 58c20-8 46-10 68-4 2 14 0 28-6 40l-46 8c-12-10-18-26-16-44Z" fill="#16324f" />
      <path d="M88 62c14-5 32-7 48-4 1 5 1 9 0 14-16-4-34-3-48 3-1-4-1-9 0-13Z" fill="#6fd3ff" opacity="0.85" />
      <path d="M94 102l46-8-4 18c-1 6-5 10-11 11l-27 5Z" fill="#f2a81d" />
      <circle cx="62" cy="84" r="9" fill="#16324f" />
      <circle cx="62" cy="84" r="4" fill="#ffc93c" />
    </svg>
  )
}
