import logging
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

import cv2
import numpy as np

from ml.violation import FrameStatus, Violation, ViolationConfig, ViolationTracker, evidence_box

from .annotate import annotate, encode_jpeg
from .detector import Analysis, SharedDetector
from .serialize import detection_dict, iso, utc_now

log = logging.getLogger("backend.camera")

STREAM_PREFIXES = ("rtsp://", "rtsps://", "rtmp://", "http://", "https://")
STATUS_INTERVAL_S = 0.5
MAX_BACKOFF_S = 30.0

ViolationHandler = Callable[["CameraWorker", Violation, bytes, bytes], None]
Publisher = Callable[[dict], None]


def is_stream(source: str) -> bool:
    return source.lower().startswith(STREAM_PREFIXES)


def is_webcam(source: str) -> bool:
    return source.isdigit()


def validate_source(source: str) -> str:
    source = source.strip()
    if not source:
        raise ValueError("source must not be empty")
    if is_webcam(source) or is_stream(source):
        return source
    if not Path(source).expanduser().is_file():
        raise ValueError("source file not found")
    return source


def open_capture(source: str) -> cv2.VideoCapture:
    if is_webcam(source):
        return cv2.VideoCapture(int(source))
    if is_stream(source):
        return cv2.VideoCapture(source)
    return cv2.VideoCapture(str(Path(source).expanduser()))


@dataclass
class CameraState:
    running: bool = False
    level: str = "aman"
    counts: dict[str, int] = field(default_factory=lambda: {"riders": 0, "helm": 0, "no_helm": 0})
    total: int = 0
    fps: float = 0.0
    last_frame_at: str | None = None
    jpeg: bytes | None = None
    seq: int = 0


class CameraWorker:
    def __init__(
        self,
        camera_id: str,
        name: str,
        source: str,
        detector: SharedDetector | None,
        track_config: ViolationConfig,
        target_fps: float,
        on_violation: ViolationHandler,
        publish: Publisher,
    ):
        self.id = camera_id
        self.name = name
        self.source = source
        self.detector = detector
        self.tracker = ViolationTracker(track_config)
        self.interval = 1.0 / target_fps
        self.on_violation = on_violation
        self.publish = publish
        self.state = CameraState()
        self.lock = threading.Lock()
        self.stop_event = threading.Event()
        self.thread = threading.Thread(target=self._run, name=f"camera-{camera_id}", daemon=True)
        self.last_status_at = 0.0
        self.last_level = "aman"
        self.last_processed: float | None = None

    def start(self) -> None:
        self.thread.start()

    def stop(self, timeout: float = 5.0) -> None:
        self.stop_event.set()
        if self.thread.is_alive() and threading.current_thread() is not self.thread:
            self.thread.join(timeout)

    def snapshot(self) -> CameraState:
        with self.lock:
            return CameraState(
                running=self.state.running,
                level=self.state.level,
                counts=dict(self.state.counts),
                total=self.state.total,
                fps=self.state.fps,
                last_frame_at=self.state.last_frame_at,
                jpeg=self.state.jpeg,
                seq=self.state.seq,
            )

    def to_dict(self) -> dict:
        state = self.snapshot()
        return {
            "id": self.id,
            "name": self.name,
            "source": self.source,
            "running": state.running,
            "level": state.level,
            "counts": state.counts,
            "total_violations": state.total,
            "fps": round(state.fps, 2),
            "last_frame_at": state.last_frame_at,
        }

    def _set_running(self, running: bool) -> None:
        with self.lock:
            self.state.running = running

    def _run(self) -> None:
        backoff = 1.0
        file_source = not (is_webcam(self.source) or is_stream(self.source))
        while not self.stop_event.is_set():
            cap = open_capture(self.source)
            try:
                if cap.isOpened():
                    self._set_running(True)
                    backoff = 1.0
                    if file_source:
                        self._read_file(cap)
                    else:
                        self._read_stream(cap)
            except Exception:
                log.exception("camera %s failed", self.id)
            finally:
                cap.release()
                self._set_running(False)
            if self.stop_event.is_set():
                break
            log.info("camera %s disconnected, retrying in %.0fs", self.id, backoff)
            self.stop_event.wait(backoff)
            backoff = min(backoff * 2, MAX_BACKOFF_S)

    def _read_file(self, cap: cv2.VideoCapture) -> None:
        video_fps = cap.get(cv2.CAP_PROP_FPS) or 0.0
        step = max(1, round(video_fps * self.interval)) if video_fps > 0 else 1
        next_due = time.monotonic()
        failures = 0
        while not self.stop_event.is_set():
            for _ in range(step - 1):
                cap.grab()
            ok, frame = cap.read()
            if not ok:
                failures += 1
                if failures > 2:
                    return
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                continue
            failures = 0
            self.process(frame)
            next_due += self.interval
            delay = next_due - time.monotonic()
            if delay > 0:
                self.stop_event.wait(delay)
            else:
                next_due = time.monotonic()

    def _read_stream(self, cap: cv2.VideoCapture) -> None:
        next_due = time.monotonic()
        while not self.stop_event.is_set():
            if not cap.grab():
                return
            if time.monotonic() < next_due:
                continue
            ok, frame = cap.retrieve()
            if not ok:
                return
            next_due = time.monotonic() + self.interval
            self.process(frame)

    def process(self, frame: np.ndarray) -> FrameStatus:
        analysis = self.detector.analyze(frame) if self.detector is not None else Analysis([], [])
        status = self.tracker.update(analysis.rider_detections())
        image = annotate(frame, analysis.detections, analysis.riders, analysis.motorcycles, status, self.name)
        jpeg = encode_jpeg(image)
        now = utc_now()
        tick = time.monotonic()
        counts = {"riders": status.riders, "helm": status.helm, "no_helm": status.no_helm}
        with self.lock:
            if self.last_processed is not None:
                instant = 1.0 / max(tick - self.last_processed, 1e-6)
                self.state.fps = instant if self.state.fps == 0 else 0.8 * self.state.fps + 0.2 * instant
            self.last_processed = tick
            self.state.level = status.level
            self.state.counts = counts
            self.state.total = status.total
            self.state.last_frame_at = iso(now)
            self.state.jpeg = jpeg
            self.state.seq += 1
        height, width = frame.shape[:2]
        for violation in status.violations:
            x1, y1, x2, y2 = evidence_box(violation.box, width, height)
            evidence = encode_jpeg(frame[y1:y2, x1:x2], quality=90)
            self.on_violation(self, violation, jpeg, evidence)
        self._maybe_publish(status, analysis, counts, now)
        return status

    def _maybe_publish(self, status: FrameStatus, analysis: Analysis, counts: dict, now: datetime) -> None:
        tick = time.monotonic()
        changed = status.level != self.last_level
        if not changed and tick - self.last_status_at < STATUS_INTERVAL_S:
            return
        self.last_status_at = tick
        self.last_level = status.level
        self.publish(
            {
                "type": "status",
                "camera_id": self.id,
                "level": status.level,
                "counts": counts,
                "total_violations": status.total,
                "detections": [detection_dict(d, r) for d, r in zip(analysis.detections, analysis.riders)],
                "ts": iso(now),
            }
        )
