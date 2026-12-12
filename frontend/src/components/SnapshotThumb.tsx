import { useState } from 'react'

interface SnapshotThumbProps {
  src: string | null
  alt: string
  onOpen: () => void
}

export function SnapshotThumb({ src, alt, onOpen }: SnapshotThumbProps) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <span className="flex h-14 w-24 items-center justify-center rounded-control bg-sunken text-[11px] text-muted">
        Tanpa gambar
      </span>
    )
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className="block h-14 w-24 overflow-hidden rounded-control border border-line bg-sunken hover:border-line-strong"
      aria-label={`Perbesar ${alt}`}
    >
      <img src={src} alt={alt} width={96} height={56} loading="lazy" className="h-full w-full object-cover" onError={() => setFailed(true)} />
    </button>
  )
}
