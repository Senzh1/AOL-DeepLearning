import type { TrackerConfig } from '../types/engine'

export const MODEL_URL = '/model/helm-v2.onnx'

export const MODEL_BYTES = 38179892

export const INPUT_SIZE = 1280

export const INPUT_STRIDE = 32

export const CONFIDENCE = 0.4

export const NMS_IOU = 0.7

export const MAX_DETECTIONS = 300

export const TRACKER_CONFIG: TrackerConfig = { conf: CONFIDENCE, window: 6, minHits: 3, maxMissed: 4, maxJump: 3 }

export const LIVE_TRACKER_CONFIG: TrackerConfig = { conf: CONFIDENCE, window: 10, minHits: 5, maxMissed: 5, maxJump: 3 }

export const FRAME_INTERVAL_S = 0.5

export const LIVE_INTERVAL_S = 0.2

export const STALE_AFTER_MS = 15000

export const MAX_STORED_VIOLATIONS = 500

export const SAMPLE_CAMERAS = [
  { id: 'contoh-1', name: 'Jalan Raya 1', url: '/contoh/cctv_jalan_1.mp4' },
  { id: 'contoh-2', name: 'Jalan Raya 2', url: '/contoh/cctv_jalan_2.mp4' },
  { id: 'contoh-3', name: 'Jalan Raya 3', url: '/contoh/cctv_jalan_3.mp4' },
]
