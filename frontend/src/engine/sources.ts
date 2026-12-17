import type { CameraSource } from '../types/engine'
import { openFile, openStream, openWebcam, shareScreen } from './video'

export function openSource(video: HTMLVideoElement, source: CameraSource): Promise<() => void> {
  if (source.kind === 'webcam') return openWebcam(video)
  if (source.kind === 'screen') return shareScreen(video)
  if (source.kind === 'live') return openStream(video, source.url ?? '')
  return openFile(video, source.url ?? '')
}
