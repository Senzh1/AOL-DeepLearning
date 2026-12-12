import { useId, useRef, useState, type DragEvent } from 'react'
import { ACCEPTED_IMAGE_TYPES } from '../lib/files'
import { buttonClass } from '../lib/ui'

interface DropZoneProps {
  onFile: (file: File) => void
  disabled?: boolean
  compact?: boolean
}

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
      className={`flex flex-col items-center justify-center gap-3 rounded-panel border-2 border-dashed text-center transition-colors duration-150 ${
        dragging ? 'border-primary bg-sunken' : 'border-line-strong bg-surface'
      } ${compact ? 'px-4 py-5' : 'px-6 py-14'}`}
    >
      {!compact ? <p className="text-base font-semibold text-ink">Seret gambar ke sini</p> : null}
      <p id={hintId} className="text-sm text-muted">
        {compact ? 'Seret gambar lain ke sini atau' : 'atau pilih dari komputer. Format JPG, PNG, WEBP atau BMP.'}
      </p>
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
