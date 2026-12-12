import logging
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

import cv2
import numpy as np

from ml.alarm import AlarmConfig, AlarmStatus, Detection, TemporalAlarm
from ml.config import CLASSES

from .annotate import annotate, encode_jpeg
from .detector import SharedDetector
from .serialize import detection_dict, iso, utc_now

log = logging.getLogger("backend.camera")

STREAM_PREFIXES = ("rtsp://", "rtsps://", "rtmp://", "http://", "https://")
STATUS_INTERVAL_S = 0.5
MAX_BACKOFF_S = 30.0

AlarmHandler = Callable[["CameraWorker", str, float, bytes], None]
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
    hits: dict[str, int] = field(default_factory=lambda: {name: 0 for name in CLASSES})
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
        alarm_config: AlarmConfig,
        target_fps: float,
        on_alarm: AlarmHandler,
        publish: Publisher,
    ):
        self.id = camera_id
        self.name = name
        self.source = source
        self.detector = detector
        self.alarm = TemporalAlarm(alarm_config)
        self.window = alarm_config.window
        self.interval = 1.0 / target_fps
        self.on_alarm = on_alarm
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
                hits=dict(self.state.hits),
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
            "hits": state.hits,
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

    def process(self, frame: np.ndarray) -> AlarmStatus:
        detections: list[Detection] = []
        if self.detector is not None:
            detections, _ = self.detector.predict(frame)
        status = self.alarm.update(detections, time.monotonic())
        image = annotate(frame, detections, status, self.name, self.window)
        jpeg = encode_jpeg(image)
        now = utc_now()
        tick = time.monotonic()
        with self.lock:
            if self.last_processed is not None:
                instant = 1.0 / max(tick - self.last_processed, 1e-6)
                self.state.fps = instant if self.state.fps == 0 else 0.8 * self.state.fps + 0.2 * instant
            self.last_processed = tick
            self.state.level = status.level
            self.state.hits = dict(status.hits)
            self.state.last_frame_at = iso(now)
            self.state.jpeg = jpeg
            self.state.seq += 1
        for name in status.triggered:
            conf = max((d.conf for d in detections if CLASSES[d.cls] == name), default=0.0)
            self.on_alarm(self, name, conf, jpeg)
        self._maybe_publish(status, detections, now)
        return status

    def _maybe_publish(self, status: AlarmStatus, detections: list[Detection], now: datetime) -> None:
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
                "hits": dict(status.hits),
                "detections": [detection_dict(d) for d in detections],
                "ts": iso(now),
            }
        )
