import { useEffect } from "react";
import { render, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCamera, type UseCamera } from "./useCamera";

function fakeStream() {
  const track = { stop: vi.fn(), addEventListener: vi.fn() };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
  return { stream, track };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

let api: UseCamera;
function TestVideo({ videoRef }: { videoRef: UseCamera["videoRef"] }) {
  return <video ref={videoRef} />;
}
function Harness() {
  const cam = useCamera();
  useEffect(() => {
    api = cam;
  });
  return <TestVideo videoRef={cam.videoRef} />;
}

const getUserMedia = vi.fn();

beforeEach(() => {
  getUserMedia.mockReset();
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("useCamera", () => {
  it("stops a stream that resolves after unmount", async () => {
    const d = deferred<MediaStream>();
    getUserMedia.mockReturnValue(d.promise);
    const { unmount } = render(<Harness />);
    unmount();
    const { stream, track } = fakeStream();
    await act(async () => d.resolve(stream));
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it("stops the first stream when start is called twice", async () => {
    const first = fakeStream();
    const second = fakeStream();
    getUserMedia.mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream);
    render(<Harness />);
    await act(async () => {});
    expect(api.status).toBe("live");
    await act(async () => api.start());
    expect(first.track.stop).toHaveBeenCalled();
    expect(second.track.stop).not.toHaveBeenCalled();
  });

  it("reports unavailable and stops the stream when play fails", async () => {
    const { stream, track } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new Error("nope"));
    render(<Harness />);
    await act(async () => {});
    expect(api.status).toBe("unavailable");
    expect(track.stop).toHaveBeenCalled();
  });

  it("maps NotAllowedError to denied", async () => {
    getUserMedia.mockRejectedValue(new DOMException("x", "NotAllowedError"));
    render(<Harness />);
    await act(async () => {});
    expect(api.status).toBe("denied");
  });

  it("stops the local stream when the video element is missing", async () => {
    const { stream, track } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    function NoVideo() {
      const cam = useCamera();
      useEffect(() => {
        api = cam;
      });
      return null;
    }
    render(<NoVideo />);
    await act(async () => {});
    expect(api.status).toBe("unavailable");
    expect(track.stop).toHaveBeenCalledTimes(1);
  });
});
