const TIMEOUT_MS = 20000

export function once(video: HTMLVideoElement, event: string, action: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer)
      video.removeEventListener(event, onEvent)
      video.removeEventListener('error', onError)
      if (error) reject(error)
      else resolve()
    }
    const onEvent = () => finish()
    const onError = () => finish(new Error('Video tidak dapat diputar. Gunakan MP4 dengan codec H.264.'))
    const timer = setTimeout(() => finish(new Error('Video terlalu lama merespons.')), TIMEOUT_MS)
    video.addEventListener(event, onEvent)
    video.addEventListener('error', onError)
    action()
  })
}

export function createVideo(): HTMLVideoElement {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  return video
}

export async function openFile(video: HTMLVideoElement, url: string): Promise<void> {
  await once(video, 'loadeddata', () => {
    video.src = url
    video.load()
  })
}

export async function openWebcam(video: HTMLVideoElement): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Browser ini tidak mendukung akses webcam.')
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: false }).catch(() => {
    throw new Error('Webcam tidak dapat dibuka. Izinkan akses kamera di browser lalu coba lagi.')
  })
  video.srcObject = stream
  await video.play()
  return stream
}

export function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return once(video, 'seeked', () => {
    video.currentTime = time
  })
}
