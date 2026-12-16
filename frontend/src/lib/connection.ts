import { BROWSER_MODE } from './config'
import type { ConnectionInput, ConnectionProblem } from '../types/ui'

const modelDetail = BROWSER_MODE
  ? 'Periksa koneksi internet lalu muat ulang halaman.'
  : 'Kamera tetap tayang, tetapi pelanggaran belum dicatat.'

export function connectionProblem({ serverDown, modelLoaded, socketClosed }: ConnectionInput): ConnectionProblem | null {
  if (serverDown) {
    return { title: 'Server tidak terhubung.', detail: 'Data terakhir tetap ditampilkan sampai server kembali.', canReconnect: true }
  }
  if (modelLoaded === false) {
    return { title: 'Model deteksi belum dimuat.', detail: modelDetail, canReconnect: BROWSER_MODE }
  }
  if (socketClosed) {
    return { title: 'Siaran status terputus.', detail: 'Level kamera dan pelanggaran baru tidak diperbarui otomatis.', canReconnect: true }
  }
  return null
}
