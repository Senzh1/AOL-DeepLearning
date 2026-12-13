import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '../lib/ui'
import type { DialogProps, DialogSize } from '../types/ui'

const widths: Record<DialogSize, string> = {
  sm: 'sm:max-w-[min(28rem,calc(100vw-2rem))]',
  md: 'sm:max-w-[min(40rem,calc(100vw-2rem))]',
  lg: 'sm:max-w-[min(68rem,calc(100vw-2rem))]',
}

export function Dialog({ open, onClose, title, description, children, footer, size = 'sm' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [edges, setEdges] = useState({ top: false, bottom: false })

  const measure = useCallback(() => {
    const body = bodyRef.current
    if (!body) return
    const top = body.scrollTop > 0
    const bottom = body.scrollTop + body.clientHeight < body.scrollHeight - 1
    setEdges((current) => (current.top === top && current.bottom === bottom ? current : { top, bottom }))
  }, [])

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

  useEffect(() => {
    if (!open) return
    measure()
    const body = bodyRef.current
    if (!body || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    if (body.firstElementChild) observer.observe(body.firstElementChild)
    return () => observer.disconnect()
  }, [open, measure])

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
      aria-describedby={description ? descriptionId : undefined}
      className={`m-auto w-fit min-w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-sheet border border-line bg-surface p-0 text-ink shadow-overlay max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none ${widths[size]}`}
    >
      {open ? (
        <div className="flex max-h-[min(92dvh,60rem)] flex-col sm:max-h-[min(90dvh,60rem)]">
          <div
            className={`flex shrink-0 items-start justify-between gap-4 border-b px-5 pt-4 pb-3 transition-colors duration-150 ${
              edges.top ? 'border-line' : 'border-transparent'
            }`}
          >
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-lg font-semibold text-ink">
                {title}
              </h2>
              {description ? (
                <p id={descriptionId} className="mt-0.5 text-sm text-muted">
                  {description}
                </p>
              ) : null}
            </div>
            <button type="button" className={buttonClass('ghost', '-mr-2 h-8 px-2.5')} onClick={onClose}>
              Tutup
            </button>
          </div>
          <div ref={bodyRef} onScroll={measure} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
            {children}
          </div>
          {footer ? (
            <div
              className={`flex shrink-0 flex-col-reverse gap-2 border-t px-5 py-3 transition-colors duration-150 sm:flex-row sm:items-center sm:justify-end max-sm:[&>button]:w-full ${
                edges.bottom ? 'border-line' : 'border-transparent'
              }`}
            >
              {footer}
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  )
}
