import { useEffect, useId, useRef, type ReactNode } from 'react'
import { buttonClass } from '../lib/ui'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  maxWidth?: string
}

export function Dialog({ open, onClose, title, children, footer, maxWidth = '28rem' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      aria-labelledby={titleId}
      style={{ maxWidth: `min(${maxWidth}, calc(100vw - 2rem))` }}
      className="m-auto w-fit min-w-[min(20rem,calc(100vw-2rem))] max-h-[min(90dvh,56rem)] overflow-hidden rounded-panel border border-line bg-surface p-0 text-ink shadow-overlay backdrop:bg-ink/40"
    >
      {open ? (
        <div className="flex max-h-[min(90dvh,56rem)] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            <button type="button" className={buttonClass('ghost', 'h-8 px-2')} onClick={onClose}>
              Tutup
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-5 py-4">{children}</div>
          {footer ? <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  )
}
