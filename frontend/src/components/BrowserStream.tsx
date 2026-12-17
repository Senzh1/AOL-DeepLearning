import { useCallback, useEffect, useRef, useState } from 'react'
import { useModelState } from '../hooks/useModelState'
import { containedSize, type Size } from '../lib/boxes'
import { paintDetections } from '../lib/draw'
import type { BrowserStreamProps } from '../types/ui'

const EMPTY: Size = { width: 0, height: 0 }

export function BrowserStream({ engine, id, name, running, detailed = false }: BrowserStreamProps) {
  const camera = engine.camera(String(id))
  const model = useModelState(engine)
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [host, setHost] = useState<Size>(EMPTY)
  const [video, setVideo] = useState<Size>(EMPTY)
  const [failure, setFailure] = useState<string | null>(null)
  const { width: shownWidth, height: shownHeight } = containedSize(video, host)

  useEffect(() => {
    const node = hostRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setHost({ width: node.clientWidth, height: node.clientHeight }))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    const frame = camera?.frame
    if (!canvas || !context || !frame || shownWidth === 0) return
    const ratio = detailed ? Math.max(2, window.devicePixelRatio || 1) : window.devicePixelRatio || 1
    const width = Math.round(shownWidth * ratio)
    const height = Math.round(shownHeight * ratio)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.drawImage(frame.bitmap, 0, 0, width, height)
    const source = { width: frame.bitmap.width, height: frame.bitmap.height }
    paintDetections(context, frame.detections, source, { width: shownWidth, height: shownHeight }, { pixelRatio: ratio, violationsOnly: !detailed })
  }, [camera, detailed, shownWidth, shownHeight])

  useEffect(() => {
    if (!camera) return
    const update = () => {
      const frame = camera.frame
      if (frame) {
        setVideo((current) =>
          current.width === frame.bitmap.width && current.height === frame.bitmap.height
            ? current
            : { width: frame.bitmap.width, height: frame.bitmap.height },
        )
      }
      setFailure(camera.error)
      draw()
    }
    update()
    return camera.subscribe(update)
  }, [camera, draw])

  const message = failure ?? (running ? null : 'Kamera tidak berjalan')

  return (
    <div ref={hostRef} className="absolute inset-0 flex items-center justify-center">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Siaran langsung ${name}`}
        style={{ width: shownWidth, height: shownHeight }}
        className={video.width === 0 ? 'hidden' : 'block'}
      />
      {message && model.phase !== 'failed' ? (
        <p className="absolute inset-x-4 text-center text-sm text-wall-ink">{message}</p>
      ) : video.width === 0 ? (
        <p className="absolute inset-x-4 text-center text-xs text-wall-muted tabular-nums">
          {model.phase === 'loading' ? loadingText(model.progress) : model.phase === 'failed' ? 'Model deteksi gagal dimuat' : 'Menyambung ke kamera...'}
        </p>
      ) : null}
    </div>
  )
}

function loadingText(progress: number): string {
  if (progress >= 1) return 'Menyiapkan model deteksi...'
  return `Mengunduh model deteksi ${Math.round(progress * 100)}%`
}
