import { useState } from 'react'

interface SnapshotThumbProps {
  src: string | null
  alt: string
  onOpen?: () => void
  size?: 'sm' | 'md'
}

const sizes = {
  sm: { box: 'h-14 w-14', px: 56 },
  md: { box: 'h-16 w-16', px: 64 },
}

export function SnapshotThumb({ src, alt, onOpen, size = 'sm' }: SnapshotThumbProps) {
  const [failed, setFailed] = useState(false)
  const { box, px } = sizes[size]
  if (!src || failed) {
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-control bg-sunken text-center text-[11px] leading-tight text-muted ${box}`}>
        Tanpa gambar
      </span>
    )
  }
  const image = (
    <img src={src} alt={alt} width={px} height={px} loading="lazy" className="h-full w-full object-cover" onError={() => setFailed(true)} />
  )
  if (!onOpen) {
    return <span className={`block shrink-0 overflow-hidden rounded-control border border-line bg-sunken ${box}`}>{image}</span>
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`block shrink-0 overflow-hidden rounded-control border border-line bg-sunken hover:border-line-strong ${box}`}
      aria-label={`Buka ${alt}`}
    >
      {image}
    </button>
  )
}
