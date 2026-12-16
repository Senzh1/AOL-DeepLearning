import { useId, useRef, useState, type FormEvent } from 'react'
import { useCreateCamera } from '../hooks/useCameraActions'
import { errorMessage } from '../lib/api'
import { BROWSER_MODE } from '../lib/config'
import { buttonClass, inputClass } from '../lib/ui'
import { validateBrowserCamera, validateCamera, type CameraFieldErrors } from '../lib/validation'
import type { AddCameraDialogProps, SourceKind } from '../types/ui'
import { Dialog } from './Dialog'
import { SegmentedControl } from './SegmentedControl'
import { VideoFileField } from './VideoFileField'

const SOURCE_OPTIONS: { value: SourceKind; label: string }[] = [
  { value: 'file', label: 'File video' },
  { value: 'webcam', label: 'Webcam' },
]

export function AddCameraDialog({ open, onClose, onCreated }: AddCameraDialogProps) {
  const [name, setName] = useState('')
  const [source, setSource] = useState('')
  const [kind, setKind] = useState<SourceKind>('file')
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<CameraFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const { submitting, create } = useCreateCamera()
  const nameRef = useRef<HTMLInputElement>(null)
  const sourceRef = useRef<HTMLInputElement>(null)
  const formId = useId()

  const close = () => {
    if (submitting) return
    setErrors({})
    setSubmitError(null)
    onClose()
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const found = BROWSER_MODE ? validateBrowserCamera(name, kind, file) : validateCamera(name, source)
    setErrors(found)
    if (found.name) {
      nameRef.current?.focus()
      return
    }
    if (found.source) {
      sourceRef.current?.focus()
      return
    }
    setSubmitError(null)
    try {
      const camera = await create({ name: name.trim(), source: source.trim(), file: kind === 'file' ? (file ?? undefined) : undefined })
      setName('')
      setSource('')
      setFile(null)
      onCreated(camera)
      onClose()
    } catch (error) {
      setSubmitError(errorMessage(error))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Tambah kamera"
      description="Kamera baru langsung tampil di dinding kamera setelah disimpan."
      size="md"
      footer={
        <>
          <button type="button" className={buttonClass('secondary')} onClick={close} disabled={submitting}>
            Batal
          </button>
          <button type="submit" form={formId} className={buttonClass('primary')} disabled={submitting}>
            {submitting ? 'Menyimpan...' : 'Simpan kamera'}
          </button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex w-full flex-col gap-5 sm:w-[min(34rem,calc(100vw-4.5rem))]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${formId}-name`} className="text-sm font-medium text-ink">
            Nama kamera
          </label>
          <input
            ref={nameRef}
            id={`${formId}-name`}
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Simpang Lima arah utara"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${formId}-name-error` : undefined}
            autoFocus
          />
          {errors.name ? (
            <p id={`${formId}-name-error`} className="text-xs font-medium text-alarm-strong">
              {errors.name}
            </p>
          ) : null}
        </div>
        {BROWSER_MODE ? (
          <>
            <SegmentedControl label="Sumber" value={kind} options={SOURCE_OPTIONS} onChange={setKind} />
            {kind === 'file' ? (
              <VideoFileField id={`${formId}-file`} file={file} error={errors.source} onChange={setFile} />
            ) : (
              <p className="text-sm text-ink-soft">Browser akan meminta izin memakai webcam setelah kamera disimpan.</p>
            )}
            <p className="text-xs text-muted">Kamera tambahan hilang saat halaman dimuat ulang. Pelanggaran yang tercatat tetap tersimpan.</p>
          </>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${formId}-source`} className="text-sm font-medium text-ink">
              Sumber video
            </label>
            <input
              ref={sourceRef}
              id={`${formId}-source`}
              className={`${inputClass} font-mono`}
              value={source}
              onChange={(event) => setSource(event.target.value)}
              placeholder="rtsp://192.168.1.10:554/stream"
              aria-invalid={Boolean(errors.source)}
              aria-describedby={`${formId}-source-hint${errors.source ? ` ${formId}-source-error` : ''}`}
              spellCheck={false}
            />
            {errors.source ? (
              <p id={`${formId}-source-error`} className="text-xs font-medium text-alarm-strong">
                {errors.source}
              </p>
            ) : null}
            <p id={`${formId}-source-hint`} className="text-xs text-muted">
              URL RTSP atau HTTP dari kamera, path file video di komputer server seperti data/videos/simpang.mp4, atau angka 0 untuk webcam.
            </p>
          </div>
        )}
        {submitError ? (
          <p role="alert" className="rounded-control border border-alarm-line/60 bg-alarm-tint px-3 py-2 text-sm text-alarm-strong">
            {submitError}
          </p>
        ) : null}
      </form>
    </Dialog>
  )
}
