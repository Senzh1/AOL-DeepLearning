import { useId, useRef, useState, type FormEvent } from 'react'
import type { ToastInput } from '../context/toast-context'
import { useToast } from '../hooks/useToast'
import { api, errorMessage } from '../lib/api'
import { formatConfidence } from '../lib/boxes'
import { formatDateTime } from '../lib/format'
import { buttonClass, inputClass } from '../lib/ui'
import { formatPlate, normalizePlate, validatePlate } from '../lib/violations'
import type { Violation, ViolationStatus } from '../types/api'
import { Dialog } from './Dialog'
import { ViolationStatusLabel } from './ViolationStatusLabel'

interface ViolationDialogProps {
  violation: Violation | null
  onClose: () => void
  onUpdated: (violation: Violation) => void
}

function savedToast(status: ViolationStatus, plate: string | null): ToastInput {
  if (status === 'valid') return { tone: 'success', title: 'Pelanggaran disahkan', description: `Tilang untuk ${plate} siap diproses.` }
  if (status === 'ditolak') return { tone: 'info', title: 'Deteksi ditolak', description: 'Catatan ini tidak akan diproses menjadi tilang.' }
  return { tone: 'info', title: 'Dikembalikan ke antrean verifikasi' }
}

export function ViolationDialog({ violation, onClose, onUpdated }: ViolationDialogProps) {
  const [plate, setPlate] = useState(violation?.plate ?? '')
  const [note, setNote] = useState(violation?.note ?? '')
  const [plateError, setPlateError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState<ViolationStatus | null>(null)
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
    setSaving(status)
    setSubmitError(null)
    try {
      const updated = await api.updateViolation(violation.id, {
        status,
        plate: cleanPlate,
        note: note.trim() === '' ? null : note.trim(),
      })
      onUpdated(updated)
      push(savedToast(status, updated.plate ?? cleanPlate))
      onClose()
    } catch (error) {
      setSubmitError(errorMessage(error))
    } finally {
      setSaving(null)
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
      maxWidth="64rem"
      footer={
        violation ? (
          <>
            <button
              type="button"
              className={buttonClass('danger', 'mr-auto')}
              onClick={() => void save('ditolak')}
              disabled={busy}
            >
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
        <div className="grid w-[min(60rem,calc(100vw-4.5rem))] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex flex-col gap-4">
            <figure className="flex flex-col gap-2">
              <figcaption className="text-xs font-medium text-muted">Frame lengkap</figcaption>
              <img
                src={api.assetUrl(violation.snapshot_url)}
                alt={`Frame lengkap dari ${cameraName}`}
                width={1280}
                height={720}
                className="aspect-video w-full rounded-control bg-sunken object-contain"
              />
            </figure>
          </div>
          <div className="flex flex-col gap-5">
            <figure className="flex flex-col gap-2">
              <figcaption className="text-xs font-medium text-muted">Potongan bukti pengendara</figcaption>
              <img
                src={api.assetUrl(violation.evidence_url)}
                alt={`Potongan bukti pengendara dari ${cameraName}`}
                width={320}
                height={320}
                className="aspect-square w-full max-w-80 rounded-control bg-sunken object-contain"
              />
            </figure>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div className="col-span-2">
                <dt className="text-xs text-muted">Status</dt>
                <dd className="mt-0.5">
                  <ViolationStatusLabel status={violation.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Kamera</dt>
                <dd className="font-medium text-ink">{cameraName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Keyakinan</dt>
                <dd className="font-mono text-ink">{formatConfidence(violation.conf)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Waktu</dt>
                <dd className="font-mono text-xs text-ink">{formatDateTime(violation.created_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">ID lintasan</dt>
                <dd className="font-mono text-ink">{violation.track_id}</dd>
              </div>
            </dl>
            <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4 border-t border-line pt-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${formId}-plate`} className="text-sm font-medium text-ink">
                  Nomor polisi
                </label>
                <input
                  ref={plateRef}
                  id={`${formId}-plate`}
                  className={`${inputClass} font-mono tracking-wide uppercase`}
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
                  <p id={`${formId}-plate-error`} className="text-xs text-alarm-700">
                    {plateError}
                  </p>
                ) : (
                  <p id={`${formId}-plate-hint`} className="text-xs text-muted">
                    Baca dari potongan bukti. Wajib diisi untuk mengesahkan tilang.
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
                  rows={2}
                  maxLength={500}
                />
              </div>
              {submitError ? (
                <p role="alert" className="rounded-control border border-alarm-500/40 bg-alarm-50 px-3 py-2 text-sm text-alarm-700">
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
