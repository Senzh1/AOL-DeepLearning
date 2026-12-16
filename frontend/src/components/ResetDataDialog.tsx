import { useState } from 'react'
import { engine } from '../engine/engine'
import { errorMessage } from '../lib/api'
import { VIOLATION_UPDATED_EVENT } from '../lib/constants'
import { buttonClass } from '../lib/ui'
import type { ResetDataDialogProps } from '../types/ui'
import { Dialog } from './Dialog'

export function ResetDataDialog({ open, onClose, onReset }: ResetDataDialogProps) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await engine?.reset()
      window.dispatchEvent(new Event(VIOLATION_UPDATED_EVENT))
      onReset()
      onClose()
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Kosongkan semua data?"
      footer={
        <>
          <button type="button" className={buttonClass('secondary')} onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button type="button" className={buttonClass('confirm')} onClick={() => void confirm()} disabled={busy}>
            {busy ? 'Mengosongkan...' : 'Kosongkan data'}
          </button>
        </>
      }
    >
      <div className="flex max-w-sm flex-col gap-3">
        <p className="text-sm text-ink-soft">
          Semua pelanggaran, bukti, nomor polisi dan catatan di browser ini dihapus dan tidak bisa dikembalikan. Kamera mulai merekam
          lagi dari awal video.
        </p>
        {failure ? (
          <p role="alert" className="text-sm text-alarm-strong">
            {failure}
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
