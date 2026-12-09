import type { Health, ClassifyResult, Kategori, Kelas, Stats } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8080";

const CLASSIFY_TIMEOUT_MS = 15_000;
const DEFAULT_TIMEOUT_MS = 10_000;

export type ApiErrorKind =
  | "network"
  | "timeout"
  | "rate_limit"
  | "not_found"
  | "conflict"
  | "invalid"
  | "server";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

const MESSAGES: Record<ApiErrorKind, string> = {
  network: "Tidak bisa menghubungi server.",
  timeout: "Server terlalu lama menjawab.",
  rate_limit: "Terlalu banyak permintaan, tunggu sebentar.",
  not_found: "Data tidak ditemukan.",
  conflict: "Data sudah dikonfirmasi atau tidak perlu konfirmasi.",
  invalid: "Input tidak valid.",
  server: "Terjadi kesalahan pada server.",
};

interface Envelope<T> {
  success: boolean;
  data: T | null;
  error: string | null;
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 422) return "invalid";
  if (status === 429) return "rate_limit";
  return "server";
}

async function readEnvelope<T>(res: Response): Promise<Envelope<T> | null> {
  try {
    return (await res.json()) as Envelope<T>;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit, timeoutMs: number): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    const kind: ApiErrorKind =
      e instanceof DOMException && e.name === "TimeoutError" ? "timeout" : "network";
    throw new ApiError(kind, MESSAGES[kind]);
  }

  if (res.status === 429) {
    throw new ApiError("rate_limit", MESSAGES.rate_limit, 429);
  }

  const body = await readEnvelope<T>(res);
  if (!res.ok || !body || !body.success) {
    const kind = kindForStatus(res.status);
    throw new ApiError(kind, body?.error || MESSAGES[kind], res.status);
  }
  return body.data as T;
}

export function health(): Promise<Health> {
  return request<Health>("/health", { method: "GET" }, DEFAULT_TIMEOUT_MS);
}

export function classify(image: Blob): Promise<ClassifyResult> {
  const form = new FormData();
  form.append("image", image, "zona.jpg");
  return request<ClassifyResult>("/classify", { method: "POST", body: form }, CLASSIFY_TIMEOUT_MS);
}

export async function confirm(id: string, kategori: Kategori, kelas: Kelas): Promise<void> {
  await request<unknown>(
    "/confirm",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, kategori, kelas }),
    },
    DEFAULT_TIMEOUT_MS,
  );
}

export function stats(): Promise<Stats> {
  return request<Stats>("/stats", { method: "GET" }, DEFAULT_TIMEOUT_MS);
}
