import { useState } from 'react'
import { api } from '../lib/api'
import { buttonClass } from '../lib/ui'
import type { CameraStreamProps } from '../types/ui'

export function ServerStream({ id, name, running }: CameraStreamProps) {
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const src = `${api.streamUrl(id)}${attempt > 0 ? `?r=${attempt}` : ''}`

  if (!running) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-4 text-center">
        <p className="text-sm font-medium text-wall-ink">Kamera tidak berjalan</p>
        <p className="text-xs text-wall-muted">Periksa sumber video atau jalankan ulang dari server.</p>
      </div>
    )
  }

  if (failed) {
    return (
      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-wall-ink">Siaran tidak dapat dimuat</p>
        <button
          type="button"
          className={buttonClass('wall', 'h-8')}
          onClick={() => {
            setFailed(false)
            setLoaded(false)
            setAttempt((value) => value + 1)
          }}
        >
          Muat ulang siaran
        </button>
      </div>
    )
  }

  return (
    <>
      {!loaded ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="animate-skeleton text-xs text-wall-muted">Menyambung ke kamera...</span>
        </div>
      ) : null}
      <img
        key={src}
        src={src}
        alt={`Siaran langsung ${name}`}
        width={1280}
        height={720}
        className="h-full w-full object-contain"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </>
  )
}
