import { useState } from 'react'
import { useDeleteCamera } from '../hooks/useCameraActions'
import { errorMessage } from '../lib/api'
import { buttonClass } from '../lib/ui'
import type { RemoveCameraDialogProps } from '../types/ui'
import { Dialog } from './Dialog'

export function RemoveCameraDialog({ camera, onClose, onRemoved }: RemoveCameraDialogProps) {
  const { deleting, remove } = useDeleteCamera()
  const [failure, setFailure] = useState<string | null>(null)

  const close = () => {
    if (deleting) return
    setFailure(null)
    onClose()
  }

  const handleConfirm = async () => {
    if (!camera) return
    setFailure(null)
    try {
      await remove(camera)
      onRemoved(camera)
      onClose()
    } catch (error) {
      setFailure(errorMessage(error))
    }
  }

  return (
    <Dialog
      open={camera !== null}
      onClose={close}
      title={camera ? `Hapus ${camera.name}?` : 'Hapus kamera'}
      footer={
        <>
          <button type="button" className={buttonClass('secondary')} onClick={close} disabled={deleting}>
            Batal
          </button>
          <button type="button" className={buttonClass('confirm')} onClick={() => void handleConfirm()} disabled={deleting}>
            {deleting ? 'Menghapus...' : 'Hapus kamera'}
          </button>
        </>
      }
    >
      <div className="flex max-w-sm flex-col gap-3">
        <p className="text-sm text-ink-soft">
          Kamera ini berhenti dipantau dan hilang dari dinding kamera. Catatan pelanggaran yang sudah tersimpan tetap ada di tabel
          pelanggaran.
        </p>
        {failure ? (
          <p role="alert" className="rounded-control border border-alarm-line/60 bg-alarm-tint px-3 py-2 text-sm text-alarm-strong">
            Kamera gagal dihapus. {failure}
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
