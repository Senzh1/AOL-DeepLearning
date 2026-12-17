import type { ModelState } from '../types/engine'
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

export function modelStatus(state: ModelState): { title: string; detail: string } {
  if (state.phase === 'failed') return { title: 'Deteksi tidak aktif', detail: 'Model gagal dimuat. Muat ulang halaman.' }
  if (state.phase === 'loading' && state.progress >= 1) return { title: 'Menyiapkan deteksi', detail: 'Model selesai diunduh' }
  if (state.phase === 'loading') return { title: 'Menyiapkan deteksi', detail: `Model terunduh ${Math.round(state.progress * 100)}%` }
  if (state.provider === 'webgpu') return { title: 'Deteksi aktif', detail: 'Memakai kartu grafis perangkat ini' }
  return { title: 'Deteksi aktif, lambat', detail: 'Kartu grafis tidak tersedia' }
}
