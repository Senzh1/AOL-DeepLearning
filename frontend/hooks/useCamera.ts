"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type CameraStatus = "idle" | "starting" | "live" | "denied" | "unavailable" | "ended";

export interface UseCamera {
  videoRef: RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  start: () => Promise<void>;
}

function statusForError(e: unknown): CameraStatus {
  const name = e instanceof DOMException ? e.name : "";
  return name === "NotAllowedError" ? "denied" : "unavailable";
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

export function useCamera(): UseCamera {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // Incremented on every start() and on cleanup; a stale attempt must not claim its stream.
  const attemptRef = useRef(0);
  const [status, setStatus] = useState<CameraStatus>("idle");

  const release = useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const start = useCallback(async () => {
    const attempt = ++attemptRef.current;
    release();
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unavailable");
      return;
    }
    setStatus("starting");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 } },
        audio: false,
      });
      if (attempt !== attemptRef.current) {
        stopStream(stream);
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("video element missing");
      stream.getVideoTracks().forEach((t) => t.addEventListener("ended", () => setStatus("ended")));
      video.srcObject = stream;
      await video.play();
      if (attempt !== attemptRef.current) return;
      setStatus("live");
    } catch (e) {
      if (attempt !== attemptRef.current) {
        stopStream(stream);
        return;
      }
      release();
      setStatus(statusForError(e));
    }
  }, [release]);

  useEffect(() => {
    // Camera permission is an external system; starting it on mount is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
    const attempts = attemptRef;
    return () => {
      attempts.current++;
      release();
    };
  }, [start, release]);

  return { videoRef, status, start };
}
