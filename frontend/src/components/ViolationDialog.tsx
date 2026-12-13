import { useId, useRef, useState, type FormEvent } from 'react'
import { useToast } from '../hooks/useToast'
import { useUpdateViolation } from '../hooks/useUpdateViolation'
import { api, errorMessage } from '../lib/api'
import { formatConfidence } from '../lib/boxes'
import { formatDateTime } from '../lib/format'
import { buttonClass, inputClass } from '../lib/ui'
import { formatPlate, normalizePlate, savedToast, validatePlate } from '../lib/violations'
import type { ViolationStatus } from '../types/api'
import type { ViolationDialogProps } from '../types/ui'
import { Dialog } from './Dialog'
import { ViolationStatusLabel } from './ViolationStatusLabel'

export function ViolationDialog({ violation, onClose, onUpdated }: ViolationDialogProps) {
  const [plate, setPlate] = useState(violation?.plate ?? '')
  const [note, setNote] = useState(violation?.note ?? '')
  const [plateError, setPlateError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const { saving, update } = useUpdateViolation()
  const plateRef = useRef<HTMLInputElement>(null)
  const formId = useId()
  const { push } = useToast()

  const close = () => {
    if (saving) return
    onClose()
  }

  const save = async (status: ViolationStatus) => {
    if (!violation) return
    if (status === 'valid') {
      const invalid = validatePlate(plate)
      setPlateError(invalid)
      if (invalid) {
        plateRef.current?.focus()
        return
      }
    } else {
      setPlateError(null)
    }
    const cleanPlate = plate.trim() === '' ? null : formatPlate(plate)
    setSubmitError(null)
    try {
      const updated = await update(violation.id, {
        status,
        plate: cleanPlate,
        note: note.trim() === '' ? null : note.trim(),
      })
      onUpdated(updated)
      push(savedToast(status, updated.plate ?? cleanPlate))
      onClose()
    } catch (error) {
      setSubmitError(errorMessage(error))
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void save('valid')
  }

  const busy = saving !== null
  const cameraName = violation ? violation.camera_name || `Kamera ${violation.camera_id}` : ''

  return (
    <Dialog
      open={violation !== null}
      onClose={close}
      title={violation ? `Pelanggaran nomor ${violation.id}` : 'Pelanggaran'}
      description={violation ? `${cameraName}, ${formatDateTime(violation.created_at)}` : undefined}
      size="lg"
      footer={
        violation ? (
          <>
            <button type="button" className={buttonClass('danger', 'sm:mr-auto')} onClick={() => void save('ditolak')} disabled={busy}>
              {saving === 'ditolak' ? 'Menyimpan...' : 'Tolak'}
            </button>
            {violation.status !== 'baru' ? (
              <button type="button" className={buttonClass('ghost')} onClick={() => void save('baru')} disabled={busy}>
                {saving === 'baru' ? 'Menyimpan...' : 'Kembalikan ke antrean'}
              </button>
            ) : null}
            <button type="button" className={buttonClass('secondary')} onClick={close} disabled={busy}>
              Batal
            </button>
            <button type="submit" form={formId} className={buttonClass('primary')} disabled={busy}>
              {saving === 'valid' ? 'Menyimpan...' : 'Sah (tilang)'}
            </button>
          </>
        ) : null
      }
    >
      {violation ? (
        <div className="grid w-full gap-6 sm:w-[min(62rem,calc(100vw-4.5rem))] lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <figure className="flex flex-col gap-2">
              <img
                src={api.assetUrl(violation.snapshot_url)}
                alt={`Frame lengkap dari ${cameraName}`}
                width={1280}
                height={720}
                className="aspect-video w-full rounded-panel bg-wall object-contain"
              />
              <figcaption className="text-xs text-muted">Frame lengkap saat pelanggaran terekam</figcaption>
            </figure>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted">Kamera</dt>
                <dd className="font-medium text-ink">{cameraName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Keyakinan model</dt>
                <dd className="font-mono text-ink tabular-nums">{formatConfidence(violation.conf)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">ID lintasan</dt>
                <dd className="font-mono text-ink tabular-nums">{violation.track_id}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Status sekarang</dt>
                <dd>
                  <ViolationStatusLabel status={violation.status} />
                </dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-col gap-5">
            <figure className="flex flex-col gap-2">
              <img
                src={api.assetUrl(violation.evidence_url)}
                alt={`Potongan bukti pengendara dari ${cameraName}`}
                width={320}
                height={320}
                className="aspect-square w-full max-w-80 rounded-panel bg-wall object-contain"
              />
              <figcaption className="text-xs text-muted">Potongan bukti pengendara. Baca nomor polisi dari sini.</figcaption>
            </figure>
            <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${formId}-plate`} className="text-sm font-medium text-ink">
                  Nomor polisi
                </label>
                <input
                  ref={plateRef}
                  id={`${formId}-plate`}
                  className="h-14 w-full rounded-control border-2 border-ink bg-surface px-3 text-center font-display text-2xl font-bold tracking-[0.08em] text-ink uppercase placeholder:font-semibold placeholder:text-line-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-alarm-line"
                  value={plate}
                  onChange={(event) => {
                    setPlate(normalizePlate(event.target.value))
                    if (plateError) setPlateError(null)
                  }}
                  onBlur={() => {
                    if (plate.trim() !== '') setPlate(formatPlate(plate))
                  }}
                  placeholder="B 1234 XYZ"
                  maxLength={12}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(plateError)}
                  aria-describedby={plateError ? `${formId}-plate-error` : `${formId}-plate-hint`}
                />
                {plateError ? (
                  <p id={`${formId}-plate-error`} className="text-xs font-medium text-alarm-strong">
                    {plateError}
                  </p>
                ) : (
                  <p id={`${formId}-plate-hint`} className="text-xs text-muted">
                    Wajib diisi untuk mengesahkan tilang. Tidak perlu untuk menolak.
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${formId}-note`} className="text-sm font-medium text-ink">
                  Catatan petugas
                </label>
                <textarea
                  id={`${formId}-note`}
                  className={`${inputClass} field-sizing-content h-auto min-h-9 resize-none py-2`}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Contoh: pembonceng juga tanpa helm"
                  rows={1}
                  maxLength={500}
                />
              </div>
              {submitError ? (
                <p role="alert" className="rounded-control border border-alarm-line/60 bg-alarm-tint px-3 py-2 text-sm text-alarm-strong">
                  {submitError}
                </p>
              ) : null}
            </form>
          </div>
        </div>
      ) : null}
    </Dialog>
  )
}
