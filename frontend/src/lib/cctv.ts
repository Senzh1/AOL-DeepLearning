import type { PublicCamera } from '../types/ui'

const HOST = 'https://dki-jkt.balitower.co.id:7028'

const STREAMS: [string, string][] = [
  ['Gerbang Pemuda C04 arah 1', '502506_JKP_SATPOL-PP_JL.-GERBANG-PEMUDA-C04_CCTV-01'],
  ['Gerbang Pemuda C04 arah 2', '502506_JKP_SATPOL-PP_JL.-GERBANG-PEMUDA-C04_CCTV-02'],
  ['Gerbang Pemuda C02 arah 1', '502155_JKP_POLDA_JL.-GERBANG-PEMUDA-C02_CCTV-01'],
  ['Gerbang Pemuda C02 arah 2', '502155_JKP_POLDA_JL.-GERBANG-PEMUDA-C02_CCTV-02'],
  ['Cideng Timur arah 2', '503343_JKP_DBM_JPO-JL.-CIDENG-TIMUR-C02_CCTV-02'],
  ['Gatot Subroto JPO 7 arah 1', '502045_JKP_POLDA_JPO-JL.-GATOT-SUBROTO-7_CCTV-01'],
  ['Gatot Subroto JPO 7 arah 2', '502045_JKP_POLDA_JPO-JL.-GATOT-SUBROTO-7_CCTV-02'],
  ['Gatot Subroto C11 arah 1', '502507_JKP_SATPOL-PP_JL.-JEND.-GATOT-SUBROTO-C11_CCTV-01'],
  ['Gatot Subroto C11 arah 2', '502507_JKP_SATPOL-PP_JL.-JEND.-GATOT-SUBROTO-C11_CCTV-02'],
  ['Flyover Ladokgi arah 1', '503536_JKP_DBM_FLYOVER-LADOKGI-C01_CCTV-01'],
  ['Flyover Ladokgi arah 2', '503536_JKP_DBM_FLYOVER-LADOKGI-C01_CCTV-02'],
  ['Letjen S. Parman C02 arah 1', '502540_JKB_SATPOL-PP_SIMPANG-JL.-LETJEN.-S.-PARMAN-C02_CCTV-01'],
  ['Letjen S. Parman C02 arah 2', '502540_JKB_SATPOL-PP_SIMPANG-JL.-LETJEN.-S.-PARMAN-C02_CCTV-02'],
  ['MH Thamrin C07 arah 2', '502491_JKP_SATPOL-PP_SIMPANG-JL.-MH.-THAMRIN-C07_CCTV-02'],
  ['MH Thamrin C09 arah 2', '502493_JKP_SATPOL-PP_SIMPANG-JL.-MH.-THAMRIN-C09_CCTV-02'],
]

export const PUBLIC_CCTV: PublicCamera[] = STREAMS.map(([name, stream]) => ({
  id: `jakarta-${stream.split('_')[0]}-${stream.slice(-2)}`,
  name,
  url: `${HOST}/${stream}/index.fmp4.m3u8`,
}))

export const PUBLIC_CCTV_PAGE = 'https://jakcctv.jakarta.go.id/publik'

export function findPublicCamera(id: string): PublicCamera | undefined {
  return PUBLIC_CCTV.find((camera) => camera.id === id)
}
