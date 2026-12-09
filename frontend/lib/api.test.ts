import { afterEach, describe, expect, it, vi } from "vitest";
import { API_URL, ApiError, classify, confirm, health, stats } from "./api";

const result = { id: "x", kelas: "plastik", kategori: "Anorganik" };

function envelope(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ success: true, data, error: null }), { status });
}

function errorEnvelope(status: number, error: string | null): Response {
  return new Response(JSON.stringify({ success: false, data: null, error }), { status });
}

function stubFetch(impl: (...args: unknown[]) => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}

async function caught(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error("expected rejection");
}

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  it("classify_unwraps_envelope", async () => {
    const fetchMock = stubFetch(async () => envelope(result));
    const blob = new Blob(["abc"], { type: "image/jpeg" });

    await expect(classify(blob)).resolves.toEqual(result);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_URL}/classify`);
    expect(init.method).toBe("POST");
    const file = (init.body as FormData).get("image") as File;
    expect(file.name).toBe("zona.jpg");
  });

  it.each([
    [404, "not_found"],
    [409, "conflict"],
    [422, "invalid"],
    [500, "server"],
  ])("envelope_error_maps_status %i", async (status, kind) => {
    stubFetch(async () => errorEnvelope(status, "pesan backend"));
    const err = await caught(health());
    expect(err).toBeInstanceOf(ApiError);
    expect(err.kind).toBe(kind);
    expect(err.status).toBe(status);
    expect(err.message).toBe("pesan backend");
  });

  it("falls back to default message when envelope has no error", async () => {
    stubFetch(async () => new Response("<html>", { status: 502 }));
    const err = await caught(stats());
    expect(err.kind).toBe("server");
    expect(err.message.length).toBeGreaterThan(0);
  });

  it("rate_limit_plain_text", async () => {
    stubFetch(async () => new Response("Too Many Requests", { status: 429 }));
    const err = await caught(health());
    expect(err.kind).toBe("rate_limit");
    expect(err.message).toBe("Terlalu banyak permintaan, tunggu sebentar.");
  });

  it("network_error", async () => {
    stubFetch(async () => {
      throw new TypeError("Failed to fetch");
    });
    const err = await caught(health());
    expect(err.kind).toBe("network");
    expect(err.message).toBe("Tidak bisa menghubungi server.");
  });

  it("timeout", async () => {
    stubFetch(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    const err = await caught(classify(new Blob(["a"])));
    expect(err.kind).toBe("timeout");
    expect(err.message).toBe("Server terlalu lama menjawab.");
  });

  it("confirm_sends_json", async () => {
    const fetchMock = stubFetch(async () => envelope(null));
    await expect(confirm("x", "Anorganik", "plastik")).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_URL}/confirm`);
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"id":"x","kategori":"Anorganik","kelas":"plastik"}');
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
  });

  it("stats and health unwrap data", async () => {
    stubFetch(async () => envelope({ total: 1 }));
    await expect(stats()).resolves.toEqual({ total: 1 });
    await expect(health()).resolves.toEqual({ total: 1 });
  });

  it("uses distinct timeouts", async () => {
    const spy = vi.spyOn(AbortSignal, "timeout");
    stubFetch(async () => envelope(result));
    await classify(new Blob(["a"]));
    await health();
    expect(spy.mock.calls.map((c) => c[0])).toEqual([15000, 10000]);
    spy.mockRestore();
  });
});
