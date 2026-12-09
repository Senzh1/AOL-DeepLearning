import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

vi.mock("@/lib/zone", () => ({ zoneRect: vi.fn(), sampleGray: vi.fn() }));

import { ANALYZE_INTERVAL_MS, STUCK_HINT_MS, useAutoCapture } from "./useAutoCapture";
import { sampleGray, zoneRect } from "@/lib/zone";

const frame = (v: number) => new Uint8Array(64 * 64).fill(v);
const video = { videoWidth: 640, videoHeight: 480 } as HTMLVideoElement;
const videoRef = { current: video };

let level = 100;
let onCapture: Mock<() => void>;

beforeEach(() => {
  vi.useFakeTimers();
  level = 100;
  onCapture = vi.fn<() => void>();
  vi.mocked(zoneRect).mockReset().mockReturnValue({ x: 0, y: 0, w: 10, h: 10 });
  vi.mocked(sampleGray).mockReset().mockImplementation(() => frame(level));
});
afterEach(() => vi.useRealTimers());

const tick = (n: number) => act(() => void vi.advanceTimersByTime(n * ANALYZE_INTERVAL_MS));

describe("useAutoCapture", () => {
  it("does_not_tick_when_disabled", () => {
    renderHook(() => useAutoCapture(videoRef, { enabled: false, onCapture }));
    tick(10);
    expect(sampleGray).not.toHaveBeenCalled();
  });

  it("ticks_when_enabled_and_skips_without_zone", () => {
    vi.mocked(zoneRect).mockReturnValue(null);
    renderHook(() => useAutoCapture(videoRef, { enabled: true, onCapture }));
    tick(3);
    expect(sampleGray).not.toHaveBeenCalled();
  });

  it("calibrate_works_when_disabled", () => {
    const { result } = renderHook(() => useAutoCapture(videoRef, { enabled: false, onCapture }));
    act(() => result.current.calibrate());
    expect(result.current.phase).toBe("empty");
  });

  it("calibrate_without_video_ready_is_ignored", () => {
    vi.mocked(zoneRect).mockReturnValue(null);
    const { result } = renderHook(() => useAutoCapture(videoRef, { enabled: true, onCapture }));
    act(() => result.current.calibrate());
    expect(result.current.phase).toBe("uncalibrated");
  });

  it("calibrates_then_captures_once_for_stable_object", () => {
    const { result } = renderHook(() => useAutoCapture(videoRef, { enabled: true, onCapture }));
    act(() => result.current.calibrate());
    expect(result.current.phase).toBe("empty");
    level = 160;
    tick(1);
    expect(result.current.phase).toBe("holding");
    tick(10);
    expect(onCapture).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe("locked");
  });

  it("manual_capture_locks_detector", () => {
    const { result } = renderHook(() => useAutoCapture(videoRef, { enabled: true, onCapture }));
    act(() => result.current.calibrate());
    act(() => result.current.notifyManualCapture());
    expect(result.current.phase).toBe("locked");
    level = 160;
    tick(10);
    expect(onCapture).not.toHaveBeenCalled();
  });

  it("stuck_after_continuous_yellow_and_cleared_by_calibrate", () => {
    const { result } = renderHook(() => useAutoCapture(videoRef, { enabled: true, onCapture }));
    act(() => result.current.calibrate());
    level = 160;
    tick(1);
    expect(result.current.phase).toBe("holding");
    act(() => void vi.advanceTimersByTime(STUCK_HINT_MS - 2 * ANALYZE_INTERVAL_MS));
    expect(result.current.stuck).toBe(false);
    act(() => void vi.advanceTimersByTime(2 * ANALYZE_INTERVAL_MS));
    expect(result.current.phase).toBe("locked");
    expect(result.current.stuck).toBe(true);
    act(() => result.current.calibrate());
    expect(result.current.phase).toBe("empty");
    expect(result.current.stuck).toBe(false);
  });

  it("not_stuck_when_object_leaves_in_time", () => {
    const { result } = renderHook(() => useAutoCapture(videoRef, { enabled: true, onCapture }));
    act(() => result.current.calibrate());
    level = 160;
    tick(10);
    level = 100;
    tick(10);
    expect(result.current.phase).toBe("empty");
    act(() => void vi.advanceTimersByTime(STUCK_HINT_MS));
    expect(result.current.stuck).toBe(false);
  });
});
