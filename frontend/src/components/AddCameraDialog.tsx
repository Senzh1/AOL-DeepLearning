import { useId, useState, type FormEvent } from 'react'
import { api, errorMessage } from '../lib/api'
import { buttonClass, inputClass } from '../lib/ui'
import type { Camera } from '../types/api'
import { validateCamera, type CameraFieldErrors } from '../lib/validation'
import { Dialog } from './Dialog'

interface AddCameraDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (camera: Camera) => void
}

export function AddCameraDialog({ open, onClose, onCreated }: AddCameraDialogProps) {
  const [name, setName] = useState('')
  const [source, setSource] = useState('')
  const [errors, setErrors] = useState<CameraFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const formId = useId()

  const close = () => {
    if (submitting) return
    setErrors({})
    setSubmitError(null)
    onClose()
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const found = validateCamera(name, source)
    setErrors(found)
    if (found.name || found.source) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const camera = await api.createCamera({ name: name.trim(), source: source.trim() })
      setName('')
      setSource('')
      onCreated(camera)
      onClose()
    } catch (error) {
      setSubmitError(errorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Tambah kamera"
      maxWidth="36rem"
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
      <form id={formId} noValidate onSubmit={submit} className="flex w-[min(32rem,calc(100vw-4.5rem))] flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${formId}-name`} className="text-sm font-medium text-ink">
            Nama kamera
          </label>
          <input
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
            <p id={`${formId}-name-error`} className="text-xs text-alarm-700">
              {errors.name}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${formId}-source`} className="text-sm font-medium text-ink">
            Sumber video
          </label>
          <input
            id={`${formId}-source`}
            className={`${inputClass} font-mono`}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder="rtsp://user:pass@192.168.1.10:554/stream atau data/videos/simpang.mp4"
            aria-invalid={Boolean(errors.source)}
            aria-describedby={`${formId}-source-hint${errors.source ? ` ${formId}-source-error` : ''}`}
            spellCheck={false}
          />
          <p id={`${formId}-source-hint`} className="text-xs text-muted">
            Isi URL RTSP atau HTTP dari kamera, path file video di komputer server, atau angka 0 untuk webcam.
          </p>
          {errors.source ? (
            <p id={`${formId}-source-error`} className="text-xs text-alarm-700">
              {errors.source}
            </p>
          ) : null}
        </div>
        {submitError ? (
          <p role="alert" className="rounded-control border border-alarm-500/40 bg-alarm-50 px-3 py-2 text-sm text-alarm-700">
            {submitError}
          </p>
        ) : null}
      </form>
    </Dialog>
  )
}
