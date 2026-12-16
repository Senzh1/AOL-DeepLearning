import { paintDetections } from '../lib/draw'
import type { Box } from '../types/api'
import type { CameraFrame } from '../types/engine'
import { evidenceBox } from './geometry'

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Bukti gagal disimpan.'))), 'image/jpeg', quality)
  })
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Browser tidak dapat menggambar bukti.')
  return [canvas, context]
}

export async function captureEvidence(frame: CameraFrame, head: Box): Promise<{ snapshot: Blob; evidence: Blob }> {
  const { bitmap, detections } = frame
  const size = { width: bitmap.width, height: bitmap.height }
  const [full, fullContext] = createCanvas(size.width, size.height)
  fullContext.drawImage(bitmap, 0, 0)
  paintDetections(fullContext, detections, size, size)
  const [left, top, right, bottom] = evidenceBox(head, size.width, size.height)
  const [crop, cropContext] = createCanvas(right - left, bottom - top)
  cropContext.drawImage(bitmap, left, top, right - left, bottom - top, 0, 0, right - left, bottom - top)
  const [snapshot, evidence] = await Promise.all([toJpeg(full, 0.8), toJpeg(crop, 0.9)])
  return { snapshot, evidence }
}
