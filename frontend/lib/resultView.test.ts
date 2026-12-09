import { describe, expect, it } from "vitest";
import { afterConfirm, toResultView } from "./resultView";
import type { ClassifyResult } from "./types";

const BASE: ClassifyResult = {
  id: "abc",
  kelas: "plastik",
  kategori: "Anorganik",
  confidence: 0.93,
  probabilitas: { organik: 0.01, plastik: 0.93, kertas: 0.02, logam: 0.02, kaca: 0.01, b3: 0.01 },
  perlu_konfirmasi: false,
  peringatan_b3: false,
  instruksi_b3: null,
  waktu_inferensi_ms: 100,
};

describe("toResultView", () => {
  it("normal", () => {
    expect(toResultView(BASE)).toEqual({
      kind: "normal",
      lit: "Anorganik",
      hints: [],
      topKelas: ["plastik", "kertas"],
      b3Danger: false,
      pct: 93,
    });
  });

  it("ragu", () => {
    const v = toResultView({ ...BASE, perlu_konfirmasi: true, confidence: 0.5 });
    expect(v.kind).toBe("ragu");
    expect(v.lit).toBeNull();
    expect(v.hints).toEqual(["Anorganik"]);
    expect(v.b3Danger).toBe(false);
    expect(v.pct).toBe(50);
  });

  it("b3", () => {
    const v = toResultView({ ...BASE, kelas: "b3", kategori: "B3", instruksi_b3: "x" });
    expect(v.kind).toBe("b3");
    expect(v.lit).toBe("B3");
    expect(v.b3Danger).toBe(true);
  });

  it("mungkin_b3", () => {
    const v = toResultView({ ...BASE, peringatan_b3: true });
    expect(v.kind).toBe("mungkin_b3");
    expect(v.lit).toBe("Anorganik");
    expect(v.hints).toEqual(["B3"]);
    expect(v.b3Danger).toBe(false);
  });

  it("ragu_wins_over_b3", () => {
    const v = toResultView({ ...BASE, kelas: "b3", kategori: "B3", perlu_konfirmasi: true, peringatan_b3: true });
    expect(v.kind).toBe("ragu");
    expect(v.lit).toBeNull();
    expect(v.b3Danger).toBe(false);
  });

  it("topKelas_sorted_descending", () => {
    const v = toResultView({
      ...BASE,
      probabilitas: { organik: 0.1, plastik: 0.2, kertas: 0.05, logam: 0.4, kaca: 0.05, b3: 0.2 },
    });
    expect(v.topKelas[0]).toBe("logam");
    expect(["plastik", "b3"]).toContain(v.topKelas[1]);
  });
});

describe("afterConfirm", () => {
  it("normal view lit with chosen category", () => {
    const v = afterConfirm(toResultView({ ...BASE, perlu_konfirmasi: true }), "kaca");
    expect(v.kind).toBe("normal");
    expect(v.lit).toBe("Anorganik");
    expect(v.hints).toEqual([]);
    expect(v.b3Danger).toBe(false);
  });

  it("b3 pick is danger", () => {
    const v = afterConfirm(toResultView({ ...BASE, perlu_konfirmasi: true }), "b3");
    expect(v.lit).toBe("B3");
    expect(v.b3Danger).toBe(true);
  });
});
