import { afterEach, describe, expect, it, vi } from "vitest";
import { cropToJpeg, sampleGray, zoneRect } from "./zone";

describe("zoneRect", () => {
  it("computes a centred square above the bottom margin", () => {
    expect(zoneRect(1280, 720)).toEqual({ x: 478, y: 360, w: 324, h: 324 });
  });

  it("returns null when a dimension is zero", () => {
    expect(zoneRect(0, 720)).toBeNull();
    expect(zoneRect(1280, 0)).toBeNull();
  });
});

describe("canvas helpers", () => {
  const rect = { x: 1, y: 2, w: 4, h: 4 };
  const video = {} as HTMLVideoElement;

  function mockCanvas(opts: {
    ctx?: unknown;
    blob?: Blob | null;
  }) {
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn().mockReturnValue(opts.ctx ?? null),
      toBlob: vi.fn((cb: BlobCallback) => cb(opts.blob ?? null)),
    };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLCanvasElement);
    return canvas;
  }

  afterEach(() => vi.restoreAllMocks());

  it("cropToJpeg draws the rect and resolves the blob", async () => {
    const drawImage = vi.fn();
    const blob = new Blob(["x"], { type: "image/jpeg" });
    const canvas = mockCanvas({ ctx: { drawImage }, blob });
    await expect(cropToJpeg(video, rect, 0.5)).resolves.toBe(blob);
    expect(drawImage).toHaveBeenCalledWith(video, 1, 2, 4, 4, 0, 0, 4, 4);
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.5);
  });

  it("cropToJpeg rejects when toBlob yields null", async () => {
    mockCanvas({ ctx: { drawImage: vi.fn() }, blob: null });
    await expect(cropToJpeg(video, rect)).rejects.toThrow("Gagal membuat gambar.");
  });

  it("throws when the 2d context is unavailable", () => {
    mockCanvas({ ctx: null });
    expect(() => sampleGray(video, rect)).toThrow("Canvas 2D tidak tersedia.");
  });

  it("sampleGray applies the luma formula", () => {
    const data = new Uint8ClampedArray([200, 100, 50, 255, 0, 0, 0, 255, 255, 255, 255, 255, 10, 20, 30, 255]);
    mockCanvas({ ctx: { drawImage: vi.fn(), getImageData: vi.fn().mockReturnValue({ data }) } });
    const gray = sampleGray(video, rect, 2);
    expect(gray).toHaveLength(4);
    expect(gray[0]).toBe(Math.trunc(0.299 * 200 + 0.587 * 100 + 0.114 * 50));
    expect(gray[1]).toBe(0);
    expect(gray[2]).toBe(255);
  });
});
