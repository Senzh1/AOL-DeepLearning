export type Level = 'aman' | 'waspada' | 'alarm'

export type ClassName = 'smoke' | 'fire'

export type CameraId = string | number

export interface Hits {
  smoke: number
  fire: number
}

export interface Health {
  status: string
  model_loaded: boolean
  model: string | null
}

export interface Camera {
  id: CameraId
  name: string
  source: string
  running: boolean
  level: Level
  hits: Hits
  fps: number
  last_frame_at: string | null
}

export interface NewCamera {
  name: string
  source: string
}

export type Box = [number, number, number, number]

export interface Detection {
  cls: 0 | 1
  name: ClassName
  conf: number
  box: Box
}

export interface DetectResult {
  width: number
  height: number
  ms: number
  detections: Detection[]
}

export interface DetectionEvent {
  id: string | number
  camera_id: CameraId
  camera_name: string
  cls: ClassName
  conf: number
  created_at: string
  snapshot_url: string | null
}

export interface EventQuery {
  limit?: number
  camera_id?: CameraId
}

export interface StatusMessage {
  type: 'status'
  camera_id: CameraId
  level: Level
  hits: Hits
  detections: Detection[]
  ts: string | number
}

export interface AlarmMessage {
  type: 'alarm'
  event: DetectionEvent
}

export type LiveMessage = StatusMessage | AlarmMessage
