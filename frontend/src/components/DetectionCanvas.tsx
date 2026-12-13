import { useCallback, useEffect, useRef } from 'react'
import { drawDetections } from '../lib/draw'
import type { DetectResult } from '../types/api'

interface DetectionCanvasProps {
  imageUrl: string
  result: DetectResult | null
  alt: string
}

export function DetectionCanvas({ imageUrl, result, alt }: DetectionCanvasProps) {
  const imageRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const redraw = useCallback(() => {
    const image = imageRef.current
    const canvas = canvasRef.current
    if (!image || !canvas) return
    const target = { width: image.clientWidth, height: image.clientHeight }
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(target.width * ratio)
    canvas.height = Math.round(target.height * ratio)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (!result) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    const source = {
      width: result.width || image.naturalWidth,
      height: result.height || image.naturalHeight,
    }
    drawDetections(ctx, result.detections, source, target, ratio, result.motorcycles ?? [])
  }, [result])

  useEffect(() => {
    redraw()
    const image = imageRef.current
    if (!image || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => redraw())
    observer.observe(image)
    return () => observer.disconnect()
  }, [redraw])

  return (
    <div className="relative inline-block max-w-full">
      <img
        ref={imageRef}
        src={imageUrl}
        alt={alt}
        onLoad={redraw}
        className="block max-h-[70dvh] w-auto max-w-full rounded-control"
      />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
    </div>
  )
}
