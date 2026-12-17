import type { LiveCameraStatus } from '../context/live-context'
import type { Camera } from '../types/api'
import type { CameraView, WallColumns, WallSummary } from '../types/ui'

export function cameraView(camera: Camera, live?: LiveCameraStatus): CameraView {
  return {
    level: live?.level ?? camera.level,
    counts: live?.counts ?? camera.counts,
    total: live?.totalViolations ?? camera.total_violations,
    lastSeen: live?.ts ?? camera.last_frame_at,
  }
}

export function summarizeWall(cameras: Camera[], statuses: Record<string, LiveCameraStatus>): WallSummary {
  const summary: WallSummary = { levels: { aman: 0, waspada: 0, pelanggaran: 0 }, riders: 0, noHelm: 0, running: 0 }
  for (const camera of cameras) {
    const view = cameraView(camera, statuses[String(camera.id)])
    summary.levels[view.level] += 1
    if (camera.running) {
      summary.running += 1
      summary.riders += view.counts.riders
      summary.noHelm += view.counts.no_helm
    }
  }
  return summary
}

export const WALL_GRID: Record<WallColumns, string> = {
  '1': 'grid-cols-1',
  '2': 'grid-cols-1 md:grid-cols-2',
  '3': 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3',
}

export function wallHeadline(wall: WallSummary, total: number): string {
  if (wall.levels.pelanggaran > 0) return `${wall.levels.pelanggaran} dari ${total} kamera merekam pelanggaran`
  if (wall.levels.waspada > 0) return `${wall.levels.waspada} kamera waspada, belum ada pelanggaran`
  return `Semua ${total} kamera aman`
}

export function ratio(part: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(Math.max(part / total, 0), 1)
}
