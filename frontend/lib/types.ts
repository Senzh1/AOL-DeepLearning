export type Kelas = "organik" | "plastik" | "kertas" | "logam" | "kaca" | "b3";
export type Kategori = "Organik" | "Anorganik" | "B3";

export interface ClassifyResult {
  id: string;
  kelas: Kelas;
  kategori: Kategori;
  confidence: number;
  probabilitas: Record<Kelas, number>;
  perlu_konfirmasi: boolean;
  peringatan_b3: boolean;
  instruksi_b3: string | null;
  waktu_inferensi_ms: number;
}

export interface Health {
  status: string;
  model_version: string;
  model_loaded: boolean;
}

export interface Stats {
  total: number;
  per_kategori: Partial<Record<Kategori, number>>;
  per_kelas: Partial<Record<Kelas, number>>;
  perlu_konfirmasi: number;
  dikonfirmasi: number;
  koreksi_beda: number;
  b3_final: number;
  peringatan_b3: number;
}
