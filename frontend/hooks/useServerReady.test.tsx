import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Health } from "@/lib/types";

vi.mock("@/lib/api", () => ({ health: vi.fn() }));

import { health } from "@/lib/api";
import { resetServerReadyMemory, useServerReady } from "./useServerReady";

const OK: Health = { status: "ok", model_version: "v7", model_loaded: true };

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(health).mockReset();
  resetServerReadyMemory();
});
afterEach(() => vi.useRealTimers());

describe("useServerReady", () => {
  it("fails twice then succeeds: checking -> ready", async () => {
    vi.mocked(health)
      .mockRejectedValueOnce(new Error("x"))
      .mockRejectedValueOnce(new Error("x"))
      .mockResolvedValue(OK);
    const { result } = renderHook(() => useServerReady());
    await act(async () => {});
    expect(result.current.state).toBe("checking");
    await act(async () => void (await vi.advanceTimersByTimeAsync(3000)));
    expect(result.current.state).toBe("checking");
    await act(async () => void (await vi.advanceTimersByTimeAsync(3000)));
    expect(result.current.state).toBe("ready");
    expect(result.current.modelVersion).toBe("v7");
    expect(health).toHaveBeenCalledTimes(3);
  });

  it("model_loaded false is not ready", async () => {
    vi.mocked(health).mockResolvedValue({ ...OK, model_loaded: false });
    const { result } = renderHook(() => useServerReady());
    await act(async () => void (await vi.advanceTimersByTimeAsync(9000)));
    expect(result.current.state).toBe("checking");
    expect(result.current.modelVersion).toBeNull();
  });

  it("gives up after 120000 ms and retry restarts", async () => {
    vi.mocked(health).mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useServerReady());
    await act(async () => void (await vi.advanceTimersByTimeAsync(120_000)));
    expect(result.current.state).toBe("gave_up");
    const calls = vi.mocked(health).mock.calls.length;
    await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)));
    expect(health).toHaveBeenCalledTimes(calls);
    act(() => result.current.retry());
    expect(result.current.state).toBe("checking");
    await act(async () => {});
    expect(health).toHaveBeenCalledTimes(calls + 1);
    await act(async () => void (await vi.advanceTimersByTimeAsync(119_000)));
    expect(result.current.state).toBe("checking");
    await act(async () => void (await vi.advanceTimersByTimeAsync(1_000)));
    expect(result.current.state).toBe("gave_up");
  });

  it("ignores late response after unmount", async () => {
    let resolve!: (h: Health) => void;
    vi.mocked(health).mockReturnValue(new Promise<Health>((r) => (resolve = r)));
    const { unmount } = renderHook(() => useServerReady());
    unmount();
    await act(async () => resolve(OK));
    await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)));
    expect(health).toHaveBeenCalledTimes(1);
  });

  it("late response from before retry does not flip the new attempt", async () => {
    let resolveOld!: (h: Health) => void;
    vi.mocked(health)
      .mockReturnValueOnce(new Promise<Health>((r) => (resolveOld = r)))
      .mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useServerReady());
    act(() => result.current.retry());
    await act(async () => resolveOld(OK));
    expect(result.current.state).toBe("checking");
    expect(result.current.modelVersion).toBeNull();
  });

  it("starts ready when the server answered within the last 60 s, and re-polls silently", async () => {
    vi.mocked(health).mockResolvedValue(OK);
    const first = renderHook(() => useServerReady());
    await act(async () => {});
    expect(first.result.current.state).toBe("ready");
    first.unmount();
    const second = renderHook(() => useServerReady());
    expect(second.result.current.state).toBe("ready");
    await act(async () => {});
    expect(health).toHaveBeenCalledTimes(2);
    expect(second.result.current.state).toBe("ready");
  });

  it("does not start ready once the last success is older than 60 s", async () => {
    vi.mocked(health).mockResolvedValue(OK);
    const first = renderHook(() => useServerReady());
    await act(async () => {});
    first.unmount();
    await act(async () => void (await vi.advanceTimersByTimeAsync(61_000)));
    const second = renderHook(() => useServerReady());
    expect(second.result.current.state).toBe("checking");
  });

  it("a failed silent re-poll flips back to checking", async () => {
    vi.mocked(health).mockResolvedValueOnce(OK).mockRejectedValue(new Error("x"));
    const first = renderHook(() => useServerReady());
    await act(async () => {});
    first.unmount();
    const second = renderHook(() => useServerReady());
    expect(second.result.current.state).toBe("ready");
    await act(async () => {});
    expect(second.result.current.state).toBe("checking");
  });
});
