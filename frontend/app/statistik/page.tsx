"use client";

import { useCallback, useRef, useState } from "react";
import { BarList, type BarRow } from "@/components/BarList";
import { ServerWaking } from "@/components/ServerWaking";
import { StatTiles } from "@/components/StatTiles";
import { useServerReady } from "@/hooks/useServerReady";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import { ApiError, stats as fetchStats } from "@/lib/api";
import { IKON, KATEGORI, KELAS } from "@/lib/labels";
import type { Stats } from "@/lib/types";

const REFRESH_MS = 5000;
const GENERIC_ERROR = "Terjadi kesalahan tak terduga.";

function kompartemenRows(s: Stats): BarRow[] {
  return KATEGORI.map((k) => ({
    label: k,
    value: s.per_kategori[k] ?? 0,
    icon: IKON[k],
    danger: k === "B3",
  }));
}

function jenisRows(s: Stats): BarRow[] {
  // Array.prototype.sort is stable, so ties keep KELAS order.
  return KELAS.map((k) => ({ label: k, value: s.per_kelas[k] ?? 0, danger: k === "b3" }))
    .sort((a, b) => b.value - a.value);
}

function Footnote({ stats, modelVersion }: { stats: Stats; modelVersion: string | null }) {
  return (
    <p className="text-sm text-neutral-600">
      {`Data sejak server terakhir menyala (reset saat restart) · diperbarui tiap 5 detik · model ${modelVersion ?? "-"} · ${stats.peringatan_b3} peringatan "mungkin B3"`}
    </p>
  );
}

function Polling({ modelVersion, onUnreachable }: { modelVersion: string | null; onUnreachable: () => void }) {
  const [data, setData] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A tick is skipped while a request is still pending, so slow responses never pile up.
  const inFlightRef = useRef(false);

  const refresh = useCallback(() => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    fetchStats()
      .then(
        (s) => {
          setData(s);
          setError(null);
        },
        (e: unknown) => {
          if (e instanceof ApiError && (e.kind === "timeout" || e.kind === "network")) onUnreachable();
          setError(e instanceof ApiError ? e.message : GENERIC_ERROR);
        },
      )
      .finally(() => {
        inFlightRef.current = false;
      });
  }, [onUnreachable]);
  useVisibleInterval(refresh, REFRESH_MS);

  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {data &&
        (data.total === 0 ? (
          <p>Belum ada sampah yang dipotret.</p>
        ) : (
          <>
            <StatTiles stats={data} />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <BarList title="Per kompartemen" rows={kompartemenRows(data)} />
              <BarList title="Per jenis" rows={jenisRows(data)} />
            </div>
            <Footnote stats={data} modelVersion={modelVersion} />
          </>
        ))}
    </>
  );
}

export default function StatistikPage() {
  const server = useServerReady();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4">
      <h1 className="text-2xl font-bold">Statistik</h1>
      {server.state === "ready" ? (
        <Polling modelVersion={server.modelVersion} onUnreachable={server.retry} />
      ) : (
        <ServerWaking state={server.state} onRetry={server.retry} inFlow />
      )}
    </main>
  );
}
