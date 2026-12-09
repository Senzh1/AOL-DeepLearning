import type { Kategori, Kelas } from "./types";

export const KELAS: readonly Kelas[] = ["organik", "plastik", "kertas", "logam", "kaca", "b3"];
export const KATEGORI: readonly Kategori[] = ["Organik", "Anorganik", "B3"];

export const KELAS_PER_KATEGORI: Record<Kategori, readonly Kelas[]> = {
  Organik: ["organik"],
  Anorganik: ["plastik", "kertas", "logam", "kaca"],
  B3: ["b3"],
};

export const IKON: Record<Kategori, string> = {
  Organik: "🍂",
  Anorganik: "🥤",
  B3: "🔋",
};

export function kategoriOf(kelas: Kelas): Kategori {
  const found = KATEGORI.find((k) => KELAS_PER_KATEGORI[k].includes(kelas));
  return found ?? "Anorganik";
}
