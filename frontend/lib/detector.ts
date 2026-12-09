export type Phase = "uncalibrated" | "empty" | "holding" | "locked";

export interface DetectorConfig {
  presenceThreshold: number;
  stableThreshold: number;
  stableMs: number;
  emptyMs: number;
  bgAlpha: number;
}

// Starting values; tuned against a real webcam by the project owner.
export const DEFAULT_DETECTOR: DetectorConfig = {
  presenceThreshold: 18,
  stableThreshold: 6,
  stableMs: 700,
  emptyMs: 500,
  bgAlpha: 0.05,
};

export interface DetectorState {
  phase: Phase;
  background: Float32Array | null;
  prev: Uint8Array | null;
  since: number;
}

type Gray = Uint8Array | Float32Array;

export function meanAbsDiff(a: Gray, b: Gray): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum / n;
}

export function createDetector(): DetectorState {
  return { phase: "uncalibrated", background: null, prev: null, since: 0 };
}

export function calibrate(_s: DetectorState, frame: Uint8Array, now: number): DetectorState {
  return { phase: "empty", background: Float32Array.from(frame), prev: frame.slice(), since: now };
}

export function lock(s: DetectorState, now: number): DetectorState {
  if (s.phase === "uncalibrated") return s;
  return { ...s, phase: "locked", since: now };
}

// Kept as floats: rounding to integers would stall slow drift (a +0.4 step rounds away).
function blend(bg: Float32Array, frame: Uint8Array, alpha: number): Float32Array {
  const out = new Float32Array(bg.length);
  for (let i = 0; i < bg.length; i++) out[i] = bg[i] * (1 - alpha) + frame[i] * alpha;
  return out;
}

export function step(
  s: DetectorState,
  frame: Uint8Array,
  now: number,
  cfg: DetectorConfig = DEFAULT_DETECTOR,
): { state: DetectorState; capture: boolean } {
  const { background } = s;
  if (s.phase === "uncalibrated" || !background) return { state: s, capture: false };

  const prev = frame.slice();
  const present = meanAbsDiff(frame, background) >= cfg.presenceThreshold;
  const next = (patch: Partial<DetectorState>, capture = false) => ({
    state: { ...s, prev, ...patch },
    capture,
  });

  switch (s.phase) {
    case "empty":
      return present
        ? next({ phase: "holding", since: now })
        : next({ background: blend(background, frame, cfg.bgAlpha) });
    case "holding": {
      if (!present) return next({ phase: "empty", since: now });
      const moved = s.prev !== null && meanAbsDiff(frame, s.prev) > cfg.stableThreshold;
      const since = moved ? now : s.since;
      if (now - since >= cfg.stableMs) return next({ phase: "locked", since: now }, true);
      return next({ since });
    }
    default:
      if (present) return next({ since: now });
      return now - s.since >= cfg.emptyMs ? next({ phase: "empty", since: now }) : next({});
  }
}
