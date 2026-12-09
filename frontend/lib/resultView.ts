import { kategoriOf } from "./labels";
import type { ClassifyResult, Kategori, Kelas } from "./types";

export type ResultKind = "normal" | "ragu" | "b3" | "mungkin_b3";

export interface ResultView {
  kind: ResultKind;
  lit: Kategori | null;
  hints: Kategori[];
  topKelas: [Kelas, Kelas];
  b3Danger: boolean;
  pct: number;
}

function topTwo(prob: Record<Kelas, number>): [Kelas, Kelas] {
  const sorted = (Object.keys(prob) as Kelas[]).sort((a, b) => prob[b] - prob[a]);
  return [sorted[0], sorted[1]];
}

function kindAndShape(r: ClassifyResult): Pick<ResultView, "kind" | "lit" | "hints" | "b3Danger"> {
  if (r.perlu_konfirmasi) return { kind: "ragu", lit: null, hints: [r.kategori], b3Danger: false };
  if (r.kategori === "B3") return { kind: "b3", lit: "B3", hints: [], b3Danger: true };
  if (r.peringatan_b3) return { kind: "mungkin_b3", lit: r.kategori, hints: ["B3"], b3Danger: false };
  return { kind: "normal", lit: r.kategori, hints: [], b3Danger: false };
}

export function toResultView(r: ClassifyResult): ResultView {
  return {
    ...kindAndShape(r),
    topKelas: topTwo(r.probabilitas),
    pct: Math.round(r.confidence * 100),
  };
}

export function afterConfirm(v: ResultView, kelas: Kelas): ResultView {
  return { ...v, kind: "normal", lit: kategoriOf(kelas), hints: [], b3Danger: kelas === "b3" };
}
