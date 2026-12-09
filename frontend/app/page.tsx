"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraView } from "@/components/CameraView";
import { Compartments } from "@/components/Compartments";
import { ResultCard } from "@/components/ResultCard";
import { useCamera } from "@/hooks/useCamera";
import { ApiError, classify } from "@/lib/api";
import { cropToJpeg, zoneRect } from "@/lib/zone";
import type { ClassifyResult } from "@/lib/types";

const GENERIC_ERROR = "Terjadi kesalahan tak terduga.";

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest("button, input, textarea, select, a") !== null;
}

export default function BinPage() {
  const { videoRef, status } = useCamera();
  const [result, setResult] = useState<ClassifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (busyRef.current || status !== "live" || !video) return;
    const rect = zoneRect(video.videoWidth, video.videoHeight);
    if (!rect) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const blob = await cropToJpeg(video, rect);
      setResult(await classify(blob));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC_ERROR);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [videoRef, status]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat || isInteractiveTarget(e.target)) return;
      e.preventDefault();
      void capture();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [capture]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[3fr_2fr]">
        <CameraView videoRef={videoRef} />
        <Compartments
          lit={result?.kategori ?? null}
          hints={[]}
          b3Danger={result?.kategori === "B3"}
        />
      </div>
      <ResultCard result={result} />
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => void capture()}
          disabled={busy || status !== "live"}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          Foto
        </button>
        <button
          type="button"
          disabled
          className="rounded-lg border border-neutral-400 px-6 py-3 disabled:opacity-50"
        >
          Kalibrasi ulang
        </button>
      </div>
    </main>
  );
}
