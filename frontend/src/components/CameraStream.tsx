import { useState } from 'react'
import { api } from '../lib/api'
import { buttonClass } from '../lib/ui'
import type { CameraId } from '../types/api'

interface CameraStreamProps {
  id: CameraId
  name: string
  running: boolean
}

export function CameraStream({ id, name, running }: CameraStreamProps) {
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const src = `${api.streamUrl(id)}${attempt > 0 ? `?r=${attempt}` : ''}`

  if (!running) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 bg-sunken px-4 text-center">
        <p className="text-sm font-medium text-ink-soft">Kamera tidak berjalan</p>
        <p className="text-xs text-muted">Periksa sumber video atau jalankan ulang dari backend.</p>
      </div>
    )
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-ink">
      {failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-sm text-white/85">Stream tidak dapat dimuat</p>
          <button
            type="button"
            className={buttonClass('secondary', 'h-8')}
            onClick={() => {
              setFailed(false)
              setLoaded(false)
              setAttempt((value) => value + 1)
            }}
          >
            Muat ulang stream
          </button>
        </div>
      ) : (
        <>
          {!loaded ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="animate-shimmer text-xs text-white/70">Memuat stream...</span>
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
      )}
    </div>
  )
}
