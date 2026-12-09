"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraView } from "@/components/CameraView";
import { ClassPicker } from "@/components/ClassPicker";
import { CameraProblem, type CameraProblemStatus } from "@/components/CameraProblem";
import { CalibratePrompt, StuckHint } from "@/components/CameraHints";
import { Compartments } from "@/components/Compartments";
import { ONBOARDING_KEY, Onboarding } from "@/components/Onboarding";
import { ResultCard } from "@/components/ResultCard";
import { ServerWaking } from "@/components/ServerWaking";
import { useAutoCapture } from "@/hooks/useAutoCapture";
import { useCamera } from "@/hooks/useCamera";
import { useServerReady } from "@/hooks/useServerReady";
import { ApiError, classify, confirm } from "@/lib/api";
import { kategoriOf } from "@/lib/labels";
import { afterConfirm, toResultView, type ResultView } from "@/lib/resultView";
import { cropToJpeg, zoneRect } from "@/lib/zone";
import type { ClassifyResult, Kelas } from "@/lib/types";

const GENERIC_ERROR = "Terjadi kesalahan tak terduga.";
const MSG_NOT_FOUND = "Data foto sudah tidak ada di server. Silakan foto ulang.";
const MSG_CONFLICT = "Pilihan sudah tercatat.";

function shouldWakeServer(e: unknown): boolean {
  return e instanceof ApiError && (e.kind === "timeout" || e.kind === "network");
}

function isCameraProblem(status: string): status is CameraProblemStatus {
  return status === "denied" || status === "unavailable" || status === "ended";
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest("button, input, textarea, select, a") !== null;
}

export default function BinPage() {
  const { videoRef, status, start } = useCamera();
  const server = useServerReady();
  const retryServer = server.retry;
  // null until localStorage has been read on the client (avoids a hydration mismatch).
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [result, setResult] = useState<ClassifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ResultView | null>(null);
  const [picked, setPicked] = useState<Kelas | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const busyRef = useRef(false);
  const confirmingRef = useRef(false);
  const currentIdRef = useRef<string | null>(null);

  const canCapture = status === "live" && server.state === "ready" && onboarded === true;

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (busyRef.current || !canCapture || !video) return;
    const rect = zoneRect(video.videoWidth, video.videoHeight);
    if (!rect) return;
    busyRef.current = true;
    setBusy(true);
    setFlashKey((k) => k + 1);
    // A new capture supersedes the previous result, so a failure never leaves it lit or pickable.
    currentIdRef.current = null;
    setResult(null);
    setView(null);
    setPicked(null);
    setError(null);
    try {
      const blob = await cropToJpeg(video, rect);
      const next = await classify(blob);
      currentIdRef.current = next.id;
      setResult(next);
      setView(toResultView(next));
      setPicked(null);
    } catch (e) {
      if (shouldWakeServer(e)) retryServer();
      setError(e instanceof ApiError ? e.message : GENERIC_ERROR);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [videoRef, canCapture, retryServer]);

  const pick = useCallback(
    async (kelas: Kelas) => {
      if (confirmingRef.current || !result || !view) return;
      const startedId = result.id;
      confirmingRef.current = true;
      setConfirming(true);
      setError(null);
      try {
        await confirm(startedId, kategoriOf(kelas), kelas);
        if (currentIdRef.current !== startedId) return;
        setView((v) => (v ? afterConfirm(v, kelas) : v));
        setPicked(kelas);
      } catch (e) {
        if (currentIdRef.current !== startedId) return;
        if (e instanceof ApiError && (e.kind === "not_found" || e.kind === "conflict")) {
          setError(e.kind === "not_found" ? MSG_NOT_FOUND : MSG_CONFLICT);
          currentIdRef.current = null;
          setResult(null);
          setView(null);
        } else {
          if (shouldWakeServer(e)) retryServer();
          setError(e instanceof ApiError ? e.message : GENERIC_ERROR);
        }
      } finally {
        confirmingRef.current = false;
        setConfirming(false);
      }
    },
    [result, view, retryServer],
  );

  const { phase, stuck, calibrate, notifyManualCapture } = useAutoCapture(videoRef, {
    enabled: canCapture,
    onCapture: () => void capture(),
  });

  const captureManually = useCallback(() => {
    if (!canCapture || busyRef.current) return;
    notifyManualCapture();
    void capture();
  }, [canCapture, notifyManualCapture, capture]);

  useEffect(() => {
    // localStorage is only available on the client; reading it in an effect keeps SSR markup stable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOnboarded(localStorage.getItem(ONBOARDING_KEY) !== null);
  }, []);

  const finishOnboarding = useCallback(() => {
    calibrate();
    localStorage.setItem(ONBOARDING_KEY, "1");
    setOnboarded(true);
  }, [calibrate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat || isInteractiveTarget(e.target)) return;
      e.preventDefault();
      captureManually();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [captureManually]);

  const showCalibratePrompt =
    onboarded === true && status === "live" && server.state === "ready" && phase === "uncalibrated";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[3fr_2fr]">
        <div className="relative">
          <CameraView videoRef={videoRef} phase={phase} flashKey={flashKey} />
          {showCalibratePrompt && <CalibratePrompt onCalibrate={calibrate} />}
          {stuck && !showCalibratePrompt && <StuckHint />}
          {isCameraProblem(status) && <CameraProblem status={status} onRetry={() => void start()} />}
          {server.state !== "ready" && !isCameraProblem(status) && (
            <ServerWaking state={server.state} onRetry={server.retry} />
          )}
        </div>
        <Compartments
          lit={view?.lit ?? null}
          hints={view?.hints ?? []}
          b3Danger={view?.b3Danger ?? false}
        />
      </div>
      <ResultCard result={result} view={view} picked={picked} />
      {view?.kind === "ragu" && !picked && (
        <ClassPicker topKelas={view.topKelas} onPick={(k) => void pick(k)} disabled={confirming} />
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={captureManually}
          disabled={busy || !canCapture}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          Foto
        </button>
        <button
          type="button"
          onClick={calibrate}
          disabled={status !== "live"}
          className="rounded-lg border border-neutral-400 px-6 py-3 disabled:opacity-50"
        >
          Kalibrasi ulang
        </button>
      </div>
      {onboarded === false && !isCameraProblem(status) && <Onboarding cameraLive={status === "live"} onStart={finishOnboarding} />}
    </main>
  );
}
