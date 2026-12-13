import { buttonClass } from '../lib/ui'
import type { FilterSheetProps } from '../types/ui'
import { Dialog } from './Dialog'

export function FilterSheet({ open, onClose, children }: FilterSheetProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Filter pelanggaran"
      description="Perubahan langsung diterapkan ke tabel."
      footer={
        <button type="button" className={buttonClass('primary')} onClick={onClose}>
          Lihat hasil
        </button>
      }
    >
      <div className="flex w-full flex-col gap-4 sm:w-[min(22rem,calc(100vw-4.5rem))]">{children}</div>
    </Dialog>
  )
}
