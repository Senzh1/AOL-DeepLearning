import { useState } from 'react'
import type { SnapshotThumbProps } from '../types/ui'

const sizes = {
  sm: { box: 'h-12 w-12', px: 48 },
  md: { box: 'h-16 w-16', px: 64 },
  lg: { box: 'h-20 w-20', px: 80 },
}

export function SnapshotThumb({ src, alt, size = 'sm' }: SnapshotThumbProps) {
  const [failed, setFailed] = useState(false)
  const { box, px } = sizes[size]
  if (!src || failed) {
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-control bg-sunken text-center text-[11px] leading-tight text-muted ${box}`}>
        Tanpa gambar
      </span>
    )
  }
  return (
    <span className={`block shrink-0 overflow-hidden rounded-control bg-wall ${box}`}>
      <img src={src} alt={alt} width={px} height={px} loading="lazy" className="h-full w-full object-cover" onError={() => setFailed(true)} />
    </span>
  )
}
