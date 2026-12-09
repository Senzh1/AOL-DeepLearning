"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { calibrate, createDetector, lock, step, type DetectorState, type Phase } from "@/lib/detector";
import { sampleGray, zoneRect } from "@/lib/zone";

export const ANALYZE_INTERVAL_MS = 125;
export const STUCK_HINT_MS = 8000;

interface Options {
  enabled: boolean;
  onCapture: () => void;
}

export interface UseAutoCapture {
  phase: Phase;
  /** True once the zone has been yellow (holding/locked) continuously for STUCK_HINT_MS. */
  stuck: boolean;
  calibrate: () => void;
  notifyManualCapture: () => void;
}

function sampleZone(video: HTMLVideoElement | null): Uint8Array | null {
  if (!video) return null;
  const rect = zoneRect(video.videoWidth, video.videoHeight);
  return rect ? sampleGray(video, rect) : null;
}

export function useAutoCapture(
  videoRef: RefObject<HTMLVideoElement | null>,
  { enabled, onCapture }: Options,
): UseAutoCapture {
  const detectorRef = useRef<DetectorState>(createDetector());
  const [phase, setPhase] = useState<Phase>("uncalibrated");
  const [stuck, setStuck] = useState(false);
  const onCaptureRef = useRef(onCapture);

  useEffect(() => {
    onCaptureRef.current = onCapture;
  }, [onCapture]);

  const commit = useCallback((next: DetectorState) => {
    detectorRef.current = next;
    setPhase((cur) => (cur === next.phase ? cur : next.phase));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      const frame = sampleZone(videoRef.current);
      if (!frame) return;
      const { state, capture } = step(detectorRef.current, frame, performance.now());
      commit(state);
      if (capture) onCaptureRef.current();
    }, ANALYZE_INTERVAL_MS);
    return () => clearInterval(id);
  }, [enabled, videoRef, commit]);

  const isYellow = phase === "holding" || phase === "locked";
  useEffect(() => {
    if (!isYellow) return;
    const id = setTimeout(() => setStuck(true), STUCK_HINT_MS);
    return () => {
      clearTimeout(id);
      setStuck(false);
    };
  }, [isYellow]);

  const recalibrate = useCallback(() => {
    const frame = sampleZone(videoRef.current);
    if (frame) commit(calibrate(detectorRef.current, frame, performance.now()));
  }, [videoRef, commit]);

  const notifyManualCapture = useCallback(() => {
    commit(lock(detectorRef.current, performance.now()));
  }, [commit]);

  return { phase, stuck, calibrate: recalibrate, notifyManualCapture };
}
