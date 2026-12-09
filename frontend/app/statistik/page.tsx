"use client";

import { useCallback, useRef, useState } from "react";
import { AutoGauge } from "@/components/AutoGauge";
import { BarList, type BarRow } from "@/components/BarList";
import { ServerWaking } from "@/components/ServerWaking";
import { StatTiles } from "@/components/StatTiles";
import { useServerReady } from "@/hooks/useServerReady";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import { ApiError, stats as fetchStats } from "@/lib/api";
import { KATEGORI, KELAS, kategoriOf } from "@/lib/labels";
import type { Stats } from "@/lib/types";

const REFRESH_MS = 5000;
const GENERIC_ERROR = "Terjadi kesalahan tak terduga.";

function kompartemenRows(s: Stats): BarRow[] {
  return KATEGORI.map((k) => ({
    label: k,
    value: s.per_kategori[k] ?? 0,
    kategori: k,
  }));
}

function jenisRows(s: Stats): BarRow[] {
  // Array.prototype.sort is stable, so ties keep KELAS order.
  return KELAS.map((k) => ({ label: k, value: s.per_kelas[k] ?? 0, kategori: kategoriOf(k) }))
    .sort((a, b) => b.value - a.value);
}

function autoPct(s: Stats): number {
  return s.total > 0 ? Math.round(((s.total - s.perlu_konfirmasi) / s.total) * 100) : 0;
}

function Footnote({ stats, modelVersion }: { stats: Stats; modelVersion: string | null }) {
  return (
    <p className="font-mono text-xs text-muted">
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
        <p role="alert" className="rounded-[10px] border border-b3/30 bg-b3-soft px-4 py-3 text-sm font-medium text-b3">
          {error}
        </p>
      )}
      {data &&
        (data.total === 0 ? (
          <p className="card p-6 text-muted">Belum ada sampah yang dipotret.</p>
        ) : (
          <>
            <StatTiles stats={data} />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr_1.4fr]">
              <AutoGauge pct={autoPct(data)} total={data.total} />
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
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 p-4 md:p-7">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Statistik</h1>
        <span className="pill ml-auto">
          <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-org" />
          diperbarui tiap 5 dtk
        </span>
      </header>
      {server.state === "ready" ? (
        <Polling modelVersion={server.modelVersion} onUnreachable={server.retry} />
      ) : (
        <ServerWaking state={server.state} onRetry={server.retry} inFlow />
      )}
    </main>
  );
}
