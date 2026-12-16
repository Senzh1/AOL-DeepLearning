import { useEffect, useId, useRef } from 'react'
import { useFullscreen } from '../hooks/useFullscreen'
import { useZoomPan } from '../hooks/useZoomPan'
import { formatFps } from '../lib/format'
import { cameraView } from '../lib/monitor'
import { buttonClass } from '../lib/ui'
import { MAX_SCALE, MIN_SCALE, zoomPercent } from '../lib/zoom'
import type { CameraViewerProps } from '../types/ui'
import { CameraStream } from './CameraStream'
import { LevelIndicator } from './LevelIndicator'

const tool = buttonClass('wall', 'h-8 px-2.5')

export function CameraViewer({ camera, live, onClose }: CameraViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const hintId = useId()
  const open = camera !== null
  const zoom = useZoomPan(stageRef, open)
  const fullscreen = useFullscreen(frameRef)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
      stageRef.current?.focus()
    }
    if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  const close = () => {
    zoom.reset()
    void fullscreen.exit()
    onClose()
  }

  const view = camera ? cameraView(camera, live) : null
  const { x, y, scale } = zoom.state

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close()
      }}
      className="m-auto w-fit max-w-[calc(100vw-1rem)] overflow-hidden rounded-sheet border border-wall-line bg-wall p-0 text-wall-ink shadow-overlay backdrop:bg-wall/85"
    >
      {camera && view ? (
        <div ref={frameRef} className={`on-dark flex flex-col bg-wall ${fullscreen.isFullscreen ? 'h-screen w-screen' : ''}`}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
            <h2 id={titleId} className="font-display text-lg font-semibold">
              {camera.name}
            </h2>
            <span aria-live="polite">
              <LevelIndicator level={view.level} surface="dark" />
            </span>
            <p className="flex flex-wrap gap-x-4 text-xs text-wall-muted">
              <span>
                Pengendara <span className="font-mono text-sm text-wall-ink tabular-nums">{view.counts.riders}</span>
              </span>
              <span>
                Helm <span className="font-mono text-sm text-aman-bright tabular-nums">{view.counts.helm}</span>
              </span>
              <span>
                Tanpa helm{' '}
                <span className={`font-mono text-sm tabular-nums ${view.counts.no_helm > 0 ? 'font-semibold text-alarm-bright' : 'text-wall-ink'}`}>
                  {view.counts.no_helm}
                </span>
              </span>
              <span>
                <span className="font-mono text-sm text-wall-ink tabular-nums">{formatFps(camera.fps)}</span> fps
              </span>
            </p>
            <div className="ml-auto flex items-center gap-1.5" role="group" aria-label="Kontrol tampilan">
              <button type="button" className={tool} onClick={zoom.zoomOut} disabled={scale <= MIN_SCALE} aria-label="Perkecil">
                <span aria-hidden="true" className="font-mono text-base leading-none">-</span>
              </button>
              <output className="min-w-12 text-center font-mono text-xs text-wall-ink tabular-nums" aria-live="polite" aria-label="Tingkat perbesaran">
                {zoomPercent(zoom.state)}
              </output>
              <button type="button" className={tool} onClick={zoom.zoomIn} disabled={scale >= MAX_SCALE} aria-label="Perbesar">
                <span aria-hidden="true" className="font-mono text-base leading-none">+</span>
              </button>
              <button type="button" className={tool} onClick={zoom.reset} disabled={scale === MIN_SCALE}>
                Ukuran asli
              </button>
              {fullscreen.supported ? (
                <button type="button" className={tool} onClick={() => void fullscreen.toggle()}>
                  {fullscreen.isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                </button>
              ) : null}
              <button type="button" className={buttonClass('ghost', 'ml-1 h-8 px-2.5 text-wall-ink hover:bg-wall-line hover:text-wall-ink')} onClick={close}>
                Tutup
              </button>
            </div>
          </div>
          <div
            ref={stageRef}
            tabIndex={0}
            role="img"
            aria-label={`Siaran langsung ${camera.name}. Gunakan tombol plus dan minus untuk memperbesar, panah untuk menggeser.`}
            aria-describedby={hintId}
            className={`relative touch-none overflow-hidden bg-black focus-visible:-outline-offset-2 ${
              fullscreen.isFullscreen ? 'min-h-0 w-full flex-1' : 'aspect-video w-[min(calc(100vw-1rem),calc((100dvh-8.5rem)*16/9),110rem)]'
            } ${scale > 1 ? (zoom.dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'}`}
            {...zoom.handlers}
            onDoubleClick={() => (scale > 1 ? zoom.reset() : zoom.zoomIn())}
          >
            <div
              className={`relative h-full w-full will-change-transform ${zoom.dragging ? '' : 'transition-transform duration-150 ease-out'}`}
              style={{ transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})` }}
            >
              <CameraStream id={camera.id} name={camera.name} running={camera.running} detailed />
            </div>
          </div>
          <p id={hintId} className="px-4 py-2 text-xs text-wall-muted">
            Gulir, cubit atau klik dua kali untuk memperbesar. Seret untuk menggeser. Tekan 0 untuk ukuran asli dan Esc untuk menutup.
          </p>
        </div>
      ) : null}
    </dialog>
  )
}
