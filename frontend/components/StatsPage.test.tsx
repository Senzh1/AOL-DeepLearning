import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Stats } from "@/lib/types";

const server = {
  state: "ready" as "checking" | "ready" | "gave_up",
  retry: vi.fn(),
  modelVersion: "v1.2" as string | null,
};
vi.mock("@/hooks/useServerReady", () => ({ useServerReady: () => server }));
vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  stats: vi.fn(),
}));

import StatistikPage from "@/app/statistik/page";
import { ApiError, stats } from "@/lib/api";

const FIXTURE: Stats = {
  total: 20,
  per_kategori: { Organik: 4, Anorganik: 13, B3: 3 },
  per_kelas: { organik: 4, plastik: 9, kertas: 2, logam: 2, b3: 3 },
  perlu_konfirmasi: 5,
  dikonfirmasi: 4,
  koreksi_beda: 2,
  b3_final: 3,
  peringatan_b3: 6,
};

const mockStats = vi.mocked(stats);

async function renderPage() {
  render(<StatistikPage />);
  await screen.findByText("Total sampah terpilah");
}

function rowOf(panel: string, label: string): HTMLElement {
  const region = screen.getByRole("region", { name: panel });
  return within(region).getByText(label).closest("li") as HTMLElement;
}

describe("Statistik page", () => {
  beforeEach(() => {
    server.state = "ready";
    server.retry.mockReset();
    server.modelVersion = "v1.2";
    mockStats.mockReset();
    mockStats.mockResolvedValue(FIXTURE);
  });

  it("shows the four tiles with labels and numbers", async () => {
    await renderPage();
    const expected: [string, string][] = [
      ["Total sampah terpilah", "20"],
      ["B3 tertangani (akhir)", "3"],
      ["Dibantu pengguna (ragu)", "5"],
      ["Pilihan pengguna ≠ tebakan model", "2"],
    ];
    for (const [label, value] of expected) {
      const tile = screen.getByText(label).closest("div") as HTMLElement;
      expect(within(tile).getByText(value)).toBeInTheDocument();
    }
  });

  it("lists kompartemen in KATEGORI order and jenis descending with missing kelas as 0", async () => {
    await renderPage();
    const komp = within(screen.getByRole("region", { name: "Per kompartemen" })).getAllByRole("listitem");
    expect(komp.map((li) => li.getAttribute("data-label"))).toEqual(["Organik", "Anorganik", "B3"]);
    const jenis = within(screen.getByRole("region", { name: "Per jenis" })).getAllByRole("listitem");
    expect(jenis.map((li) => li.getAttribute("data-label"))).toEqual([
      "plastik", "organik", "b3", "kertas", "logam", "kaca",
    ]);
    expect(within(rowOf("Per jenis", "kaca")).getByText("0")).toBeInTheDocument();
  });

  it("sizes bars relative to the panel maximum and colors B3 red", async () => {
    await renderPage();
    expect(rowOf("Per jenis", "plastik").querySelector("[data-bar]")).toHaveStyle({ width: "100%" });
    expect(rowOf("Per jenis", "organik").querySelector("[data-bar]")).toHaveStyle({ width: "44.44444444444444%" });
    expect(rowOf("Per jenis", "kaca").querySelector("[data-bar]")).toHaveStyle({ width: "0%" });
    expect(rowOf("Per jenis", "b3").querySelector("[data-bar]")).toHaveClass("bg-red-600");
    expect(rowOf("Per jenis", "plastik").querySelector("[data-bar]")).toHaveClass("bg-blue-600");
  });

  it("renders the footnote with model version and B3 warning count", async () => {
    await renderPage();
    expect(
      screen.getByText(
        'Data sejak server terakhir menyala (reset saat restart) · diperbarui tiap 5 detik · model v1.2 · 6 peringatan "mungkin B3"',
      ),
    ).toBeInTheDocument();
  });

  it("shows the empty text and no bars when total is 0", async () => {
    mockStats.mockResolvedValue({ ...FIXTURE, total: 0, per_kategori: {}, per_kelas: {} });
    render(<StatistikPage />);
    expect(await screen.findByText("Belum ada sampah yang dipotret.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Per jenis" })).toBeNull();
    expect(document.querySelector("[data-bar]")).toBeNull();
  });

  it("shows no bars width when every panel value is 0 but total is positive", async () => {
    mockStats.mockResolvedValue({ ...FIXTURE, per_kategori: {}, per_kelas: {} });
    await renderPage();
    expect(document.querySelector("[data-bar]")).toBeNull();
  });

  it("shows the waking state and does not fetch while the server is not ready", () => {
    server.state = "checking";
    render(<StatistikPage />);
    expect(screen.getByText(/Server sedang bangun/)).toBeInTheDocument();
    expect(mockStats).not.toHaveBeenCalled();
  });

  it("offers retry when the server gave up", () => {
    server.state = "gave_up";
    render(<StatistikPage />);
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
  });

  it("shows the error message but keeps the last data when a refresh fails", async () => {
    await renderPage();
    mockStats.mockRejectedValue(new ApiError("network", "Tidak bisa menghubungi server."));
    // Becoming visible triggers an immediate refresh.
    document.dispatchEvent(new Event("visibilitychange"));
    expect(await screen.findByText("Tidak bisa menghubungi server.")).toBeInTheDocument();
    expect(screen.getByText("Total sampah terpilah")).toBeInTheDocument();
    expect(server.retry).toHaveBeenCalledTimes(1);
  });

  it("does not wake the server for a non-network failure", async () => {
    await renderPage();
    mockStats.mockRejectedValue(new ApiError("server", "Terjadi kesalahan pada server."));
    document.dispatchEvent(new Event("visibilitychange"));
    await screen.findByText("Terjadi kesalahan pada server.");
    expect(server.retry).not.toHaveBeenCalled();
  });

  it("renders the waking banner in flow so it does not cover the heading", () => {
    server.state = "checking";
    render(<StatistikPage />);
    expect(screen.getByRole("heading", { name: "Statistik" })).toBeInTheDocument();
    expect(screen.getByRole("status")).not.toHaveClass("absolute");
  });

  it("skips refresh ticks while a stats request is still pending", async () => {
    vi.useFakeTimers();
    try {
      mockStats.mockReturnValue(new Promise(() => {}));
      render(<StatistikPage />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(mockStats).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
