import { describe, expect, it } from "vitest";
import { calibrate, createDetector, lock, meanAbsDiff, step, type DetectorState } from "./detector";

const SIZE = 64 * 64;
const fill = (v: number) => new Uint8Array(SIZE).fill(v);

function run(s: DetectorState, frames: Array<[number, number]>) {
  let state = s;
  const captures: number[] = [];
  for (const [v, t] of frames) {
    const r = step(state, fill(v), t);
    state = r.state;
    if (r.capture) captures.push(t);
  }
  return { state, captures };
}

const calibrated = () => calibrate(createDetector(), fill(100), -100);
const times = (from: number, to: number, every = 100) =>
  Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every);

describe("detector", () => {
  it("uncalibrated_never_captures", () => {
    const { state, captures } = run(createDetector(), times(0, 2000).map((t) => [200, t]));
    expect(captures).toEqual([]);
    expect(state.phase).toBe("uncalibrated");
  });

  it("empty_to_holding_to_capture", () => {
    const { state, captures } = run(calibrated(), times(0, 700).map((t) => [160, t]));
    expect(captures).toEqual([700]);
    expect(state.phase).toBe("locked");
  });

  it("moving_object_resets_stability", () => {
    const frames = times(0, 2000).map((t, i): [number, number] => [i % 2 ? 180 : 160, t]);
    const { state, captures } = run(calibrated(), frames);
    expect(captures).toEqual([]);
    expect(state.phase).toBe("holding");
  });

  it("locked_until_empty_for_emptyMs", () => {
    const locked = run(calibrated(), times(0, 700).map((t) => [160, t])).state;
    const a = run(locked, times(800, 1100).map((t) => [100, t]));
    expect(a.state.phase).toBe("locked");
    const b = run(a.state, [[160, 1200]]);
    expect(b.state.phase).toBe("locked");
    const c = run(b.state, times(1300, 1600).map((t) => [100, t]));
    expect(c.state.phase).toBe("locked");
    const d = run(c.state, [[100, 1700]]);
    expect(d.state.phase).toBe("empty");
    expect([...a.captures, ...b.captures, ...c.captures, ...d.captures]).toEqual([]);
  });

  it("slow_light_drift_adapts", () => {
    // ~+0.75 gray level per 125 ms up to +50; a frozen background would leave `empty` (diff >= 18).
    const frames = Array.from({ length: 68 }, (_, i): [number, number] => [100 + Math.floor(i * 0.75), i * 125]);
    const { state, captures } = run(calibrated(), frames);
    expect(state.phase).toBe("empty");
    expect(captures).toEqual([]);
  });

  it("slow_drift_would_leave_empty_without_adaptation", () => {
    const frozen = step(calibrated(), fill(150), 0);
    expect(frozen.state.phase).toBe("holding");
  });

  it("object_removed_before_stable", () => {
    const held = run(calibrated(), times(0, 300).map((t) => [160, t]));
    expect(held.state.phase).toBe("holding");
    const gone = run(held.state, [[100, 400]]);
    expect(gone.state.phase).toBe("empty");
    expect(gone.captures).toEqual([]);
  });

  it("meanAbsDiff_symmetric_example", () => {
    expect(meanAbsDiff(new Uint8Array([0, 10]), new Uint8Array([10, 0]))).toBe(10);
  });

  it("is_immutable", () => {
    const s = calibrated();
    const bg = s.background!.slice();
    const frame = fill(101);
    const copy = frame.slice();
    const r = step(s, frame, 0);
    expect(s.background).toEqual(bg);
    expect(frame).toEqual(copy);
    expect(r.state.background).not.toBe(s.background);
    expect(r.state.prev).not.toBe(frame);
  });

  it("lock_forces_locked_only_when_calibrated", () => {
    expect(lock(createDetector(), 0).phase).toBe("uncalibrated");
    expect(lock(calibrated(), 5).phase).toBe("locked");
  });

  it("meanAbsDiff_empty_is_zero", () => {
    expect(meanAbsDiff(new Uint8Array(0), new Uint8Array(0))).toBe(0);
  });
});
