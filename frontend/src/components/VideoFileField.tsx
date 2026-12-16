import { useRef } from 'react'
import { buttonClass } from '../lib/ui'
import type { VideoFileFieldProps } from '../types/ui'

export function VideoFileField({ id, file, error, onChange }: VideoFileFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        File video
      </label>
      <div className="flex items-center gap-3 rounded-control border border-line-strong/70 bg-surface p-1.5">
        <button type="button" className={buttonClass('secondary', 'h-8 shrink-0')} onClick={() => inputRef.current?.click()}>
          Pilih video
        </button>
        <span className="min-w-0 truncate text-sm text-ink-soft">{file ? file.name : 'Belum ada file dipilih'}</span>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="sr-only"
          tabIndex={-1}
          aria-describedby={`${id}-hint`}
          aria-invalid={Boolean(error)}
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        />
      </div>
      {error ? <p className="text-xs font-medium text-alarm-strong">{error}</p> : null}
      <p id={`${id}-hint`} className="text-xs text-muted">
        MP4 H.264 atau WebM. Video diproses di perangkat ini dan tidak diunggah ke mana pun.
      </p>
    </div>
  )
}
