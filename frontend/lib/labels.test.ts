import { describe, expect, it } from "vitest";
import { IKON, KATEGORI, KELAS, KELAS_PER_KATEGORI, kategoriOf } from "./labels";

describe("labels", () => {
  it("maps kelas to kategori", () => {
    expect(kategoriOf("kaca")).toBe("Anorganik");
    expect(kategoriOf("b3")).toBe("B3");
    expect(kategoriOf("organik")).toBe("Organik");
  });

  it("lists kelas per kategori", () => {
    expect(KELAS_PER_KATEGORI.Anorganik).toEqual(["plastik", "kertas", "logam", "kaca"]);
    expect(KELAS_PER_KATEGORI.Organik).toEqual(["organik"]);
    expect(KELAS_PER_KATEGORI.B3).toEqual(["b3"]);
  });

  it("exposes constants", () => {
    expect(KELAS).toHaveLength(6);
    expect(KATEGORI).toEqual(["Organik", "Anorganik", "B3"]);
    expect(IKON).toEqual({ Organik: "🍂", Anorganik: "🥤", B3: "🔋" });
  });
});
