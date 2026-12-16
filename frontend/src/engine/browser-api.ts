import type { ApiClient } from '../lib/api'
import type { DetectResult } from '../types/api'
import type { BrowserEngine } from './engine'

async function detectImage(engine: BrowserEngine, image: Blob, signal?: AbortSignal): Promise<DetectResult> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(image)
  } catch {
    throw new Error('Gambar tidak dapat dibaca. Coba berkas JPG atau PNG lain.')
  }
  const { width, height } = bitmap
  const { detections, ms } = await engine.detector.detect(bitmap)
  signal?.throwIfAborted()
  const noHelm = detections.filter((detection) => detection.name === 'no_helm').length
  return { width, height, ms, detections, motorcycles: [], summary: { helm: detections.length - noHelm, no_helm: noHelm, violations: noHelm } }
}

export function createBrowserApi(engine: BrowserEngine): ApiClient {
  return {
    baseUrl: '',
    health: async () => {
      const state = engine.detector.state()
      return {
        status: 'ok',
        model_loaded: state.phase !== 'failed',
        model: state.phase === 'ready' ? state.provider : null,
        rider_filter: false,
      }
    },
    listCameras: () => engine.listCameras(),
    createCamera: (input) => engine.addCamera(input),
    deleteCamera: async (id) => engine.removeCamera(String(id)),
    streamUrl: () => '',
    snapshotUrl: () => '',
    detect: (image, _filename, signal) => detectImage(engine, image, signal),
    listViolations: (query) => engine.store.list(query),
    updateViolation: async (id, patch) => {
      const updated = await engine.store.update(id, patch)
      if (!updated) throw new Error('Pelanggaran tidak ditemukan. Muat ulang daftar.')
      return updated
    },
    stats: () => engine.store.stats(),
    assetUrl: (path) => path,
  }
}
