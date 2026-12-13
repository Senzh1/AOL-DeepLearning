import type { ConnectionInput, ConnectionProblem } from '../types/ui'

export function connectionProblem({ serverDown, modelLoaded, socketClosed }: ConnectionInput): ConnectionProblem | null {
  if (serverDown) {
    return { title: 'Server tidak terhubung.', detail: 'Data terakhir tetap ditampilkan sampai server kembali.', canReconnect: true }
  }
  if (modelLoaded === false) {
    return { title: 'Model deteksi belum dimuat.', detail: 'Kamera tetap tayang, tetapi pelanggaran belum dicatat.', canReconnect: false }
  }
  if (socketClosed) {
    return { title: 'Siaran status terputus.', detail: 'Level kamera dan pelanggaran baru tidak diperbarui otomatis.', canReconnect: true }
  }
  return null
}
