"use client";

import { useCallback, useEffect, useState } from "react";
import { health } from "@/lib/api";

export type ServerState = "checking" | "ready" | "gave_up";

export const RECENT_READY_MS = 60_000;

// Module-level so a client-side navigation (Bin <-> Statistik) does not flash the waking banner.
let lastReadyAt = 0;

/** Test helper: forget the last known ready time. */
export function resetServerReadyMemory() {
  lastReadyAt = 0;
}

function recentlyReady(): boolean {
  return lastReadyAt > 0 && Date.now() - lastReadyAt < RECENT_READY_MS;
}

interface Options {
  intervalMs?: number;
  giveUpMs?: number;
}

export interface UseServerReady {
  state: ServerState;
  retry: () => void;
  modelVersion: string | null;
}

export function useServerReady({ intervalMs = 3000, giveUpMs = 120_000 }: Options = {}): UseServerReady {
  const [state, setState] = useState<ServerState>(() => (recentlyReady() ? "ready" : "checking"));
  const [modelVersion, setModelVersion] = useState<string | null>(null);
  // Bumping the attempt restarts polling and the give-up clock.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();

    const poll = async () => {
      try {
        const h = await health();
        if (cancelled) return;
        if (h.model_loaded) {
          lastReadyAt = Date.now();
          setModelVersion(h.model_version);
          setState("ready");
          return;
        }
      } catch {
        if (cancelled) return;
      }
      // A silent re-poll that fails means the server went back to sleep: surface the banner.
      setState((cur) => (cur === "ready" ? "checking" : cur));
      if (Date.now() - startedAt >= giveUpMs) {
        setState("gave_up");
        return;
      }
      timer = setTimeout(() => void poll(), intervalMs);
    };
    void poll();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [attempt, intervalMs, giveUpMs]);

  const retry = useCallback(() => {
    lastReadyAt = 0;
    setState("checking");
    setAttempt((a) => a + 1);
  }, []);

  return { state, retry, modelVersion };
}
