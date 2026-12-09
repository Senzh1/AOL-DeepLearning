import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResultCard } from "./ResultCard";
import { afterConfirm, toResultView } from "@/lib/resultView";
import type { ClassifyResult } from "@/lib/types";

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

function renderFor(r: ClassifyResult, picked: Parameters<typeof ResultCard>[0]["picked"] = null) {
  const v = picked ? afterConfirm(toResultView(r), picked) : toResultView(r);
  render(<ResultCard result={r} view={v} picked={picked} />);
}

describe("ResultCard", () => {
  it("placeholder when empty", () => {
    render(<ResultCard result={null} view={null} picked={null} />);
    expect(
      screen.getByText("Siap. Taruh satu sampah di kotak hijau dan tahan ±1 detik (atau tekan Spasi / tombol Foto)."),
    ).toBeInTheDocument();
  });

  it("normal copy", () => {
    renderFor(BASE);
    expect(screen.getByText("plastik → Anorganik · 93%")).toBeInTheDocument();
  });

  it("ragu copy", () => {
    renderFor({ ...BASE, perlu_konfirmasi: true, confidence: 0.55 });
    expect(screen.getByText("Sistem ragu (plastik 55%). Pilih jenisnya:")).toBeInTheDocument();
  });

  it("b3 copy with full instruction", () => {
    renderFor({ ...BASE, kelas: "b3", kategori: "B3", confidence: 0.9, instruksi_b3: "Jangan dibuang sembarangan." });
    expect(screen.getByText("⚠ B3 · 90%")).toBeInTheDocument();
    expect(screen.getByText("Jangan dibuang sembarangan.")).toBeInTheDocument();
  });

  it("mungkin_b3 copy", () => {
    renderFor({ ...BASE, peringatan_b3: true, probabilitas: { ...BASE.probabilitas, b3: 0.27 } });
    expect(
      screen.getByText("⚠ Mungkin B3 (27%). Kalau ini baterai, lampu, atau elektronik, masukkan ke wadah B3."),
    ).toBeInTheDocument();
  });

  it("picked shows user-chosen copy without percentage", () => {
    renderFor({ ...BASE, perlu_konfirmasi: true }, "kaca");
    expect(screen.getByText("kaca → Anorganik · dipilih pengguna")).toBeInTheDocument();
  });

  it("picked b3 is red-toned with the frontend B3 instruction", () => {
    renderFor({ ...BASE, perlu_konfirmasi: true }, "b3");
    expect(screen.getByText("Masukkan ke wadah B3. Jangan dibuang ke sampah biasa.")).toBeInTheDocument();
    expect(screen.getByText("b3 → B3 · dipilih pengguna").parentElement).toHaveClass("border-red-600");
  });

  it("picked non-b3 has no B3 instruction", () => {
    renderFor({ ...BASE, perlu_konfirmasi: true }, "kaca");
    expect(screen.queryByText(/wadah B3/)).not.toBeInTheDocument();
  });
});
