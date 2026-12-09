import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const videoRef = { current: null as HTMLVideoElement | null };
const cam = { status: "live" as string, start: vi.fn() };
vi.mock("@/hooks/useCamera", () => ({
  useCamera: () => ({ videoRef, status: cam.status, start: cam.start }),
}));

const server = { state: "ready" as "checking" | "ready" | "gave_up", retry: vi.fn() };
vi.mock("@/hooks/useServerReady", () => ({
  useServerReady: () => ({ state: server.state, retry: server.retry, modelVersion: null }),
}));

const auto = { calibrate: vi.fn(), enabled: undefined as boolean | undefined, phase: "uncalibrated", stuck: false, notify: vi.fn() };
vi.mock("@/hooks/useAutoCapture", () => ({
  useAutoCapture: (_r: unknown, opts: { enabled: boolean }) => {
    auto.enabled = opts.enabled;
    return { phase: auto.phase, stuck: auto.stuck, calibrate: auto.calibrate, notifyManualCapture: auto.notify };
  },
}));

const classifyMock = vi.fn();
vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  classify: (...a: unknown[]) => classifyMock(...a),
}));

import BinPage from "@/app/page";
import { ONBOARDING_KEY } from "@/components/Onboarding";

beforeEach(() => {
  localStorage.clear();
  cam.status = "live";
  cam.start.mockReset();
  server.state = "ready";
  server.retry.mockReset();
  auto.calibrate.mockReset();
  auto.notify.mockReset();
  auto.phase = "uncalibrated";
  auto.stuck = false;
  classifyMock.mockReset();
  localStorage.setItem(ONBOARDING_KEY, "1");
});

describe("BinPage states", () => {
  it("server_waking_disables_capture", () => {
    server.state = "checking";
    render(<BinPage />);
    expect(screen.getByText("Server sedang bangun (±1 menit)…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Foto" })).toBeDisabled();
    expect(auto.enabled).toBe(false);
  });

  it("server_gave_up_retry", () => {
    server.state = "gave_up";
    render(<BinPage />);
    expect(screen.getByText("Server belum menjawab.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(server.retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Foto" })).toBeDisabled();
  });

  it("camera_denied_message_and_retry", () => {
    cam.status = "denied";
    render(<BinPage />);
    expect(
      screen.getByText(
        "Akses kamera ditolak. Klik ikon kamera di address bar, pilih Izinkan, lalu klik Coba lagi.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(cam.start).toHaveBeenCalledTimes(1);
  });

  it("camera_unavailable_shows_message", () => {
    cam.status = "unavailable";
    render(<BinPage />);
    expect(screen.getByText("Kamera tidak ditemukan.")).toBeInTheDocument();
  });

  it("camera_ended_shows_message", () => {
    cam.status = "ended";
    render(<BinPage />);
    expect(screen.getByText("Kamera terputus.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
  });

  it("auto_capture_enabled_when_all_ready", () => {
    render(<BinPage />);
    expect(auto.enabled).toBe(true);
  });

  it("onboarding_once", () => {
    localStorage.clear();
    const { unmount } = render(<BinPage />);
    expect(screen.getByRole("dialog", { name: "Selamat datang 👋" })).toBeInTheDocument();
    expect(screen.getByText("Izinkan akses kamera")).toBeInTheDocument();
    expect(auto.enabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Kalibrasi & mulai" }));
    expect(auto.calibrate).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(ONBOARDING_KEY)).toBe("1");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    unmount();
    render(<BinPage />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("onboarding_button_disabled_until_camera_live", () => {
    localStorage.clear();
    cam.status = "starting";
    render(<BinPage />);
    expect(screen.getByRole("button", { name: "Kalibrasi & mulai" })).toBeDisabled();
    expect(localStorage.getItem(ONBOARDING_KEY)).toBeNull();
  });

  it("onboarding_camera_problem_does_not_trap_user", () => {
    localStorage.clear();
    cam.status = "denied";
    const { rerender } = render(<BinPage />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(cam.start).toHaveBeenCalledTimes(1);
    cam.status = "live";
    rerender(<BinPage />);
    expect(screen.getByRole("dialog", { name: "Selamat datang 👋" })).toBeInTheDocument();
  });

  it("space_ignored_while_onboarding_shows", async () => {
    localStorage.clear();
    render(<BinPage />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: " " });
    await Promise.resolve();
    expect(classifyMock).not.toHaveBeenCalled();
    expect(auto.enabled).toBe(false);
  });

  it("onboarding_focuses_start_button_when_camera_live", () => {
    localStorage.clear();
    render(<BinPage />);
    expect(screen.getByRole("button", { name: "Kalibrasi & mulai" })).toHaveFocus();
  });

  it("onboarding_focuses_heading_while_camera_starting", () => {
    localStorage.clear();
    cam.status = "starting";
    render(<BinPage />);
    expect(screen.getByRole("heading", { name: "Selamat datang 👋" })).toHaveFocus();
  });

  it("returning_visitor_uncalibrated_gets_calibrate_prompt", () => {
    render(<BinPage />);
    expect(screen.getByText("Jauhkan tangan dan wajah dari kotak, lalu klik Kalibrasi.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kalibrasi" }));
    expect(auto.calibrate).toHaveBeenCalledTimes(1);
  });

  it("no_calibrate_prompt_once_calibrated", () => {
    auto.phase = "empty";
    render(<BinPage />);
    expect(screen.queryByText(/Jauhkan tangan dan wajah/)).not.toBeInTheDocument();
  });

  it("no_calibrate_prompt_while_server_waking_or_first_visit", () => {
    server.state = "checking";
    const { unmount } = render(<BinPage />);
    expect(screen.queryByText(/Jauhkan tangan dan wajah/)).not.toBeInTheDocument();
    unmount();
    server.state = "ready";
    localStorage.clear();
    render(<BinPage />);
    expect(screen.queryByText(/Jauhkan tangan dan wajah/)).not.toBeInTheDocument();
  });

  it("stuck_hint_shown_when_detector_reports_stuck", () => {
    auto.phase = "locked";
    auto.stuck = true;
    render(<BinPage />);
    expect(
      screen.getByText("Kotak kuning terus? Angkat sampahnya, lalu klik Kalibrasi ulang."),
    ).toBeInTheDocument();
  });

  it("no_stuck_hint_by_default", () => {
    auto.phase = "locked";
    render(<BinPage />);
    expect(screen.queryByText(/Kotak kuning terus/)).not.toBeInTheDocument();
  });

  it("space_while_server_waking_does_not_lock_detector", async () => {
    server.state = "checking";
    render(<BinPage />);
    fireEvent.keyDown(document.body, { key: " " });
    await Promise.resolve();
    expect(auto.notify).not.toHaveBeenCalled();
    expect(classifyMock).not.toHaveBeenCalled();
  });
});
