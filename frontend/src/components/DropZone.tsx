import { useId, useRef, useState, type DragEvent } from 'react'
import { ACCEPTED_IMAGE_TYPES } from '../lib/files'
import { buttonClass } from '../lib/ui'
import type { DropZoneProps } from '../types/ui'

export function DropZone({ onFile, disabled = false, compact = false }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const hintId = useId()

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const file = event.dataTransfer.files?.[0]
    if (file) onFile(file)
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`flex rounded-panel border-2 border-dashed transition-colors duration-150 ${
        dragging ? 'border-primary bg-tint' : 'border-line-strong/60 bg-surface'
      } ${compact ? 'flex-col items-start gap-3 px-5 py-4' : 'flex-col items-start gap-4 px-6 py-12 sm:px-10 sm:py-16'}`}
    >
      {!compact ? (
        <div>
          <p className="font-display text-xl font-semibold text-ink">{dragging ? 'Lepaskan untuk menganalisis' : 'Seret foto lalu lintas ke sini'}</p>
          <p id={hintId} className="mt-1 max-w-xl text-sm text-muted">
            Atau pilih dari komputer. Format JPG, PNG, WEBP atau BMP sampai 15 MB. Kotak hijau menandai helm, merah menandai pengendara
            tanpa helm, abu putus putus menandai kepala tanpa helm yang bukan pengendara, dan biru menandai sepeda motor.
          </p>
        </div>
      ) : (
        <p id={hintId} className="text-sm text-muted">
          Seret gambar lain ke sini atau pilih dari komputer.
        </p>
      )}
      <button
        type="button"
        className={buttonClass(compact ? 'secondary' : 'primary')}
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        aria-describedby={hintId}
      >
        {compact ? 'Pilih gambar lain' : 'Pilih gambar'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="file-input"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
