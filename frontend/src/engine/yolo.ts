import type { Box, ClassName, Detection } from '../types/api'
import type { Letterbox } from '../types/engine'
import { CONFIDENCE, INPUT_SIZE, INPUT_STRIDE, MAX_DETECTIONS, NMS_IOU } from './constants'
import { iou } from './geometry'

const CLASS_NAMES: ClassName[] = ['helm', 'no_helm']

export function letterbox(width: number, height: number, size = INPUT_SIZE): Letterbox {
  const scale = Math.min(size / width, size / height)
  const w = Math.round(width * scale)
  const h = Math.round(height * scale)
  const inputWidth = Math.ceil(w / INPUT_STRIDE) * INPUT_STRIDE
  const inputHeight = Math.ceil(h / INPUT_STRIDE) * INPUT_STRIDE
  return {
    inputWidth,
    inputHeight,
    scale,
    width: w,
    height: h,
    left: Math.max(0, Math.round((inputWidth - w) / 2 - 0.1)),
    top: Math.max(0, Math.round((inputHeight - h) / 2 - 0.1)),
  }
}

export function toTensor(pixels: Uint8ClampedArray): Float32Array {
  const count = pixels.length / 4
  const tensor = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    tensor[i] = pixels[i * 4] / 255
    tensor[count + i] = pixels[i * 4 + 1] / 255
    tensor[2 * count + i] = pixels[i * 4 + 2] / 255
  }
  return tensor
}

export function suppress(detections: Detection[], threshold = NMS_IOU): Detection[] {
  const kept: Detection[] = []
  for (const candidate of [...detections].sort((a, b) => b.conf - a.conf)) {
    if (kept.length >= MAX_DETECTIONS) break
    if (!kept.some((other) => iou(other.box, candidate.box) > threshold)) kept.push(candidate)
  }
  return kept
}

export function decode(output: Float32Array, box: Letterbox, width: number, height: number, confidence = CONFIDENCE): Detection[] {
  const count = output.length / (4 + CLASS_NAMES.length)
  const found: Detection[] = []
  const x = (value: number) => Math.min(Math.max((value - box.left) / box.scale, 0), width)
  const y = (value: number) => Math.min(Math.max((value - box.top) / box.scale, 0), height)
  for (let i = 0; i < count; i += 1) {
    const helm = output[4 * count + i]
    const noHelm = output[5 * count + i]
    const cls = noHelm > helm ? 1 : 0
    const conf = cls === 1 ? noHelm : helm
    if (conf < confidence) continue
    const cx = output[i]
    const cy = output[count + i]
    const halfW = output[2 * count + i] / 2
    const halfH = output[3 * count + i] / 2
    const corners: Box = [x(cx - halfW), y(cy - halfH), x(cx + halfW), y(cy + halfH)]
    found.push({ cls, name: CLASS_NAMES[cls], conf, box: corners, rider: true })
  }
  return suppress(found)
}
