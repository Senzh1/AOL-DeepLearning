import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVisibleInterval } from "./useVisibleInterval";

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("useVisibleInterval", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
  });
  afterEach(() => vi.useRealTimers());

  it("calls fn immediately and then on every interval while visible", () => {
    const fn = vi.fn();
    renderHook(() => useVisibleInterval(fn, 5000));
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("makes no calls while hidden and calls at once when it becomes visible", () => {
    setVisibility("hidden");
    const fn = vi.fn();
    renderHook(() => useVisibleInterval(fn, 5000));
    vi.advanceTimersByTime(20_000);
    expect(fn).toHaveBeenCalledTimes(0);
    act(() => setVisibility("visible"));
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("stops the interval when the page becomes hidden", () => {
    const fn = vi.fn();
    renderHook(() => useVisibleInterval(fn, 5000));
    act(() => setVisibility("hidden"));
    vi.advanceTimersByTime(20_000);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("uses the latest fn and stops after unmount", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ fn }) => useVisibleInterval(fn, 5000), {
      initialProps: { fn: first },
    });
    rerender({ fn: second });
    vi.advanceTimersByTime(5000);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    unmount();
    vi.advanceTimersByTime(20_000);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
