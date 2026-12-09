import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClassifyResult } from "@/lib/types";

const videoRef = { current: null as HTMLVideoElement | null };

vi.mock("@/hooks/useCamera", () => ({
  useCamera: () => ({ videoRef, status: "live", start: vi.fn() }),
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
}));

import BinPage from "@/app/page";
import { classify, ApiError } from "@/lib/api";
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
});
