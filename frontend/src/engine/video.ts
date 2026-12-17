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

export async function openFile(video: HTMLVideoElement, url: string): Promise<() => void> {
  await once(video, 'loadeddata', () => {
    video.src = url
    video.load()
  })
  return () => {
    video.removeAttribute('src')
    video.load()
  }
}

async function openMedia(video: HTMLVideoElement, stream: MediaStream): Promise<() => void> {
  video.srcObject = stream
  await video.play()
  return () => {
    stream.getTracks().forEach((track) => track.stop())
    video.srcObject = null
  }
}

export async function openWebcam(video: HTMLVideoElement): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Browser ini tidak mendukung akses webcam.')
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: false }).catch(() => {
    throw new Error('Webcam tidak dapat dibuka. Izinkan akses kamera di browser lalu coba lagi.')
  })
  return openMedia(video, stream)
}

export async function shareScreen(video: HTMLVideoElement): Promise<() => void> {
  if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('Bagikan layar hanya tersedia di browser laptop atau komputer.')
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }).catch(() => {
    throw new Error('Layar belum dibagikan. Pilih tab atau jendela lalu coba lagi.')
  })
  return openMedia(video, stream)
}

export async function openStream(video: HTMLVideoElement, url: string): Promise<() => void> {
  const { default: Hls } = await import('hls.js')
  if (!Hls.isSupported()) {
    const close = await openFile(video, url)
    await video.play()
    return close
  }
  const hls = new Hls({ liveMaxLatencyDurationCount: 6, liveSyncDurationCount: 2, backBufferLength: 10 })
  try {
    await new Promise<void>((resolve, reject) => {
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) reject(new Error('Siaran CCTV tidak dapat dibuka. Kameranya mungkin sedang mati.'))
      })
      once(video, 'loadeddata', () => {
        hls.loadSource(url)
        hls.attachMedia(video)
      }).then(resolve, reject)
    })
    await video.play()
  } catch (error) {
    hls.destroy()
    throw error
  }
  return () => hls.destroy()
}

export function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return once(video, 'seeked', () => {
    video.currentTime = time
  })
}
