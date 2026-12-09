import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClassifyResult } from "@/lib/types";

const videoRef = { current: null as HTMLVideoElement | null };

vi.mock("@/hooks/useCamera", () => ({
  useCamera: () => ({ videoRef, status: "live", start: vi.fn() }),
}));

const serverRetry = vi.fn();
vi.mock("@/hooks/useServerReady", () => ({
  useServerReady: () => ({ state: "ready", retry: serverRetry, modelVersion: null }),
}));

const auto = {
  onCapture: null as null | (() => void),
  calibrate: vi.fn(),
  notifyManualCapture: vi.fn(),
  phase: "empty" as "uncalibrated" | "empty" | "holding" | "locked",
};

vi.mock("@/hooks/useAutoCapture", () => ({
  useAutoCapture: (_ref: unknown, opts: { onCapture: () => void }) => {
    auto.onCapture = opts.onCapture;
    return { phase: auto.phase, calibrate: auto.calibrate, notifyManualCapture: auto.notifyManualCapture };
  },
}));

vi.mock("@/lib/zone", async (orig) => ({
  ...(await orig<typeof import("@/lib/zone")>()),
  zoneRect: vi.fn(),
  cropToJpeg: vi.fn(),
  sampleGray: vi.fn(),
}));

vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  classify: vi.fn(),
  confirm: vi.fn(),
}));

import BinPage from "@/app/page";
import { classify, confirm, ApiError } from "@/lib/api";
import { zoneRect, cropToJpeg } from "@/lib/zone";

const RESULT: ClassifyResult = {
  id: "abc",
  kelas: "plastik",
  kategori: "Anorganik",
  confidence: 0.93,
  probabilitas: { organik: 0.01, plastik: 0.93, kertas: 0.02, logam: 0.02, kaca: 0.01, b3: 0.01 },
  perlu_konfirmasi: false,
  peringatan_b3: false,
  instruksi_b3: null,
  waktu_inferensi_ms: 120,
};

beforeEach(() => {
  localStorage.setItem("smartbin.onboarded.v1", "1");
  auto.onCapture = null;
  auto.phase = "empty";
  auto.calibrate.mockReset();
  auto.notifyManualCapture.mockReset();
  serverRetry.mockReset();
  vi.mocked(classify).mockReset().mockResolvedValue(RESULT);
  vi.mocked(zoneRect).mockReset().mockReturnValue({ x: 0, y: 0, w: 10, h: 10 });
  vi.mocked(cropToJpeg).mockReset().mockResolvedValue(new Blob(["x"], { type: "image/jpeg" }));
});

describe("BinPage", () => {
  it("foto_button_classifies_and_lights", async () => {
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    expect(await screen.findByText("plastik → Anorganik · 93%")).toBeInTheDocument();
    expect(classify).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "lit");
  });

  it("space_triggers_capture", async () => {
    render(<BinPage />);
    fireEvent.keyDown(document.body, { key: " " });
    await waitFor(() => expect(classify).toHaveBeenCalledTimes(1));
    await screen.findByText("plastik → Anorganik · 93%");
  });

  it("space_on_button_ignored", async () => {
    const user = userEvent.setup();
    render(<BinPage />);
    const foto = screen.getByRole("button", { name: "Foto" });
    foto.focus();
    // keydown alone (no click) on the button must not trigger the document Space handler.
    fireEvent.keyDown(foto, { key: " " });
    await Promise.resolve();
    expect(classify).not.toHaveBeenCalled();
    // Real keyboard activation: exactly one capture via the button click.
    await user.keyboard(" ");
    await screen.findByText("plastik → Anorganik · 93%");
    expect(classify).toHaveBeenCalledTimes(1);
  });

  it("video_not_ready_ignored", async () => {
    vi.mocked(zoneRect).mockReturnValue(null);
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await Promise.resolve();
    expect(classify).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Foto" })).toBeEnabled();
  });

  it("classify_error_shows_message", async () => {
    vi.mocked(classify).mockRejectedValue(new ApiError("network", "Tidak bisa menghubungi server."));
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    expect(await screen.findByText("Tidak bisa menghubungi server.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Foto" })).toBeEnabled();
  });

  it("classify_network_or_timeout_error_wakes_server", async () => {
    vi.mocked(classify).mockRejectedValueOnce(new ApiError("timeout", "Server terlalu lama menjawab."));
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("Server terlalu lama menjawab.");
    expect(serverRetry).toHaveBeenCalledTimes(1);
    vi.mocked(classify).mockRejectedValueOnce(new ApiError("network", "Tidak bisa menghubungi server."));
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("Tidak bisa menghubungi server.");
    expect(serverRetry).toHaveBeenCalledTimes(2);
  });

  it("classify_other_errors_do_not_wake_server", async () => {
    vi.mocked(classify).mockRejectedValue(new ApiError("rate_limit", "Terlalu banyak permintaan, tunggu sebentar."));
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("Terlalu banyak permintaan, tunggu sebentar.");
    expect(serverRetry).not.toHaveBeenCalled();
  });

  it("failed_capture_clears_previous_result", async () => {
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("plastik → Anorganik · 93%");
    vi.mocked(classify).mockRejectedValue(new ApiError("server", "Terjadi kesalahan pada server."));
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("Terjadi kesalahan pada server.");
    expect(screen.queryByText("plastik → Anorganik · 93%")).not.toBeInTheDocument();
    expect(screen.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "off");
  });

  it("failed_capture_removes_picker", async () => {
    vi.mocked(classify).mockResolvedValueOnce({ ...RESULT, perlu_konfirmasi: true, confidence: 0.55 });
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByRole("button", { name: "kaca" });
    vi.mocked(classify).mockRejectedValue(new ApiError("server", "Terjadi kesalahan pada server."));
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("Terjadi kesalahan pada server.");
    expect(screen.queryByRole("button", { name: "kaca" })).not.toBeInTheDocument();
  });

  it("manual_foto_ignored_while_busy_does_not_notify", async () => {
    vi.mocked(classify).mockReturnValue(new Promise(() => {}));
    render(<BinPage />);
    fireEvent.keyDown(document.body, { key: " " });
    await waitFor(() => expect(classify).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(document.body, { key: " " });
    expect(auto.notifyManualCapture).toHaveBeenCalledTimes(1);
  });

  it("auto_and_manual_single_request", async () => {
    vi.mocked(classify).mockReturnValue(new Promise(() => {}));
    render(<BinPage />);
    act(() => auto.onCapture?.());
    await waitFor(() => expect(classify).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(document.body, { key: " " });
    act(() => auto.onCapture?.());
    await Promise.resolve();
    expect(classify).toHaveBeenCalledTimes(1);
  });

  it("manual_foto_notifies_detector", async () => {
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("plastik → Anorganik · 93%");
    expect(auto.notifyManualCapture).toHaveBeenCalledTimes(1);
  });

  it("recalibrate_button_calls_calibrate", () => {
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Kalibrasi ulang" }));
    expect(auto.calibrate).toHaveBeenCalledTimes(1);
  });

  it("zone_color_follows_phase", () => {
    auto.phase = "holding";
    render(<BinPage />);
    expect(screen.getByTestId("zona-deteksi")).toHaveAttribute("data-phase", "holding");
  });
});

describe("BinPage result states", () => {
  const RAGU: ClassifyResult = { ...RESULT, perlu_konfirmasi: true, confidence: 0.55 };

  async function captureRagu() {
    vi.mocked(classify).mockResolvedValue(RAGU);
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("Sistem ragu (plastik 55%). Pilih jenisnya:");
  }

  it("b3_result_is_red", async () => {
    vi.mocked(classify).mockResolvedValue({
      ...RESULT,
      kelas: "b3",
      kategori: "B3",
      instruksi_b3: "Serahkan ke petugas.",
    });
    render(<BinPage />);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("Serahkan ke petugas.");
    expect(screen.getByTestId("komp-B3")).toHaveAttribute("data-danger", "true");
    expect(screen.getByTestId("komp-B3")).toHaveAttribute("data-state", "lit");
  });

  it("picking_b3_shows_red_card_and_instruction", async () => {
    vi.mocked(confirm).mockResolvedValue(undefined);
    await captureRagu();
    fireEvent.click(screen.getByRole("button", { name: "b3" }));
    expect(await screen.findByText("Masukkan ke wadah B3. Jangan dibuang ke sampah biasa.")).toBeInTheDocument();
    expect(screen.getByTestId("komp-B3")).toHaveAttribute("data-danger", "true");
  });

  it("ragu_shows_picker_and_hint", async () => {
    await captureRagu();
    expect(screen.getByRole("button", { name: "kaca" })).toBeInTheDocument();
    expect(screen.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "hint");
  });

  it("pick_confirms_with_category", async () => {
    vi.mocked(confirm).mockResolvedValue(undefined);
    await captureRagu();
    fireEvent.click(screen.getByRole("button", { name: "plastik" }));
    await waitFor(() => expect(screen.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "lit"));
    expect(confirm).toHaveBeenCalledWith("abc", "Anorganik", "plastik");
    expect(screen.getByText("plastik → Anorganik · dipilih pengguna")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "kaca" })).not.toBeInTheDocument();
  });

  it("confirm_404_resets", async () => {
    vi.mocked(confirm).mockRejectedValue(new ApiError("not_found", "x", 404));
    await captureRagu();
    fireEvent.click(screen.getByRole("button", { name: "plastik" }));
    expect(
      await screen.findByText("Data foto sudah tidak ada di server. Silakan foto ulang."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "kaca" })).not.toBeInTheDocument();
    expect(screen.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "off");
    vi.mocked(classify).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await waitFor(() => expect(classify).toHaveBeenCalledTimes(1));
  });

  it("confirm_409_resets", async () => {
    vi.mocked(confirm).mockRejectedValue(new ApiError("conflict", "x", 409));
    await captureRagu();
    fireEvent.click(screen.getByRole("button", { name: "plastik" }));
    expect(await screen.findByText("Pilihan sudah tercatat.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "kaca" })).not.toBeInTheDocument();
  });

  it("confirm_other_error_keeps_picker", async () => {
    vi.mocked(confirm).mockRejectedValue(new ApiError("network", "Tidak bisa menghubungi server."));
    await captureRagu();
    fireEvent.click(screen.getByRole("button", { name: "plastik" }));
    expect(await screen.findByText("Tidak bisa menghubungi server.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "kaca" })).toBeEnabled();
  });

  it("double_click_single_confirm", async () => {
    vi.mocked(confirm).mockReturnValue(new Promise(() => {}));
    await captureRagu();
    const btn = screen.getByRole("button", { name: "plastik" });
    act(() => {
      btn.click();
      btn.click();
    });
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("new_capture_replaces_picker", async () => {
    await captureRagu();
    vi.mocked(classify).mockResolvedValue(RESULT);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    await screen.findByText("plastik → Anorganik · 93%");
    expect(screen.queryByRole("button", { name: "kaca" })).not.toBeInTheDocument();
  });

  describe("stale confirm", () => {
    const NEXT: ClassifyResult = { ...RESULT, id: "new", kelas: "logam", probabilitas: { ...RESULT.probabilitas, plastik: 0.02, logam: 0.93 } };

    async function pickThenNewCapture() {
      let settle!: { resolve: () => void; reject: (e: unknown) => void };
      vi.mocked(confirm).mockReturnValue(
        new Promise<void>((resolve, reject) => {
          settle = { resolve, reject };
        }),
      );
      await captureRagu();
      fireEvent.click(screen.getByRole("button", { name: "plastik" }));
      vi.mocked(classify).mockResolvedValue(NEXT);
      fireEvent.click(screen.getByRole("button", { name: "Foto" }));
      await screen.findByText("logam → Anorganik · 93%");
      return settle;
    }

    it("late_success_ignored", async () => {
      const settle = await pickThenNewCapture();
      await act(async () => settle.resolve());
      expect(screen.getByText("logam → Anorganik · 93%")).toBeInTheDocument();
      expect(screen.queryByText(/dipilih pengguna/)).not.toBeInTheDocument();
    });

    it("late_404_ignored", async () => {
      const settle = await pickThenNewCapture();
      await act(async () => settle.reject(new ApiError("not_found", "x", 404)));
      expect(screen.getByText("logam → Anorganik · 93%")).toBeInTheDocument();
      expect(screen.queryByText(/sudah tidak ada/)).not.toBeInTheDocument();
      expect(screen.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "lit");
    });
  });
});
