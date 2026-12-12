import logging
import re
import threading
import uuid
from pathlib import Path

from ml.alarm import AlarmConfig

from .camera import CameraWorker, validate_source
from .detector import SharedDetector
from .events import EventStore
from .hub import Hub
from .serialize import iso, utc_now
from .settings import Settings

log = logging.getLogger("backend.manager")

VIDEO_EXTENSIONS = frozenset({".mp4", ".avi", ".mov", ".mkv", ".webm", ".m4v"})
SNAPSHOT_NAME = re.compile(r"^[A-Za-z0-9_-]+\.jpg$")


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:40] or "camera"


class CameraManager:
    def __init__(self, settings: Settings, detector: SharedDetector | None, store: EventStore, hub: Hub):
        self.settings = settings
        self.detector = detector
        self.store = store
        self.hub = hub
        self.cameras: dict[str, CameraWorker] = {}
        self.lock = threading.Lock()
        self.alarm_config = AlarmConfig(
            conf=settings.conf,
            window=settings.alarm_window,
            min_hits=settings.alarm_min_hits,
            cooldown_s=settings.alarm_cooldown_s,
        )
        settings.snapshots_dir.mkdir(parents=True, exist_ok=True)

    def all(self) -> list[CameraWorker]:
        with self.lock:
            return list(self.cameras.values())

    def get(self, camera_id: str) -> CameraWorker | None:
        with self.lock:
            return self.cameras.get(camera_id)

    def add(self, name: str, source: str, camera_id: str | None = None) -> CameraWorker:
        source = validate_source(source)
        with self.lock:
            camera_id = camera_id or uuid.uuid4().hex[:12]
            if camera_id in self.cameras:
                camera_id = f"{camera_id}-{uuid.uuid4().hex[:4]}"
            worker = CameraWorker(
                camera_id=camera_id,
                name=name,
                source=source,
                detector=self.detector,
                alarm_config=self.alarm_config,
                target_fps=self.settings.target_fps,
                on_alarm=self._handle_alarm,
                publish=self.hub.publish,
            )
            self.cameras[camera_id] = worker
        worker.start()
        log.info("camera %s added (%s)", camera_id, source)
        return worker

    def remove(self, camera_id: str) -> bool:
        with self.lock:
            worker = self.cameras.pop(camera_id, None)
        if worker is None:
            return False
        worker.stop()
        log.info("camera %s removed", camera_id)
        return True

    def register_samples(self) -> list[CameraWorker]:
        folder = self.settings.samples_dir
        if not folder.is_dir():
            return []
        added = []
        for path in sorted(folder.iterdir()):
            if path.is_file() and path.suffix.lower() in VIDEO_EXTENSIONS:
                added.append(self.add(path.stem, str(path), camera_id=f"sample-{slugify(path.stem)}"))
        return added

    def stop_all(self) -> None:
        with self.lock:
            workers = list(self.cameras.values())
            self.cameras.clear()
        for worker in workers:
            worker.stop_event.set()
        for worker in workers:
            worker.stop()

    def snapshot_path(self, filename: str) -> Path | None:
        if not SNAPSHOT_NAME.match(filename):
            return None
        root = self.settings.snapshots_dir.resolve()
        path = (root / filename).resolve()
        if path.parent != root or not path.is_file():
            return None
        return path

    def _handle_alarm(self, worker: CameraWorker, cls: str, conf: float, jpeg: bytes) -> None:
        now = utc_now()
        filename = f"{worker.id}_{cls}_{now:%Y%m%dT%H%M%S}_{uuid.uuid4().hex[:6]}.jpg"
        try:
            (self.settings.snapshots_dir / filename).write_bytes(jpeg)
            event = self.store.add(worker.id, worker.name, cls, conf, iso(now), filename)
        except Exception:
            log.exception("could not record alarm for camera %s", worker.id)
            return
        log.warning("alarm %s on camera %s (conf %.2f)", cls, worker.id, conf)
        self.hub.publish({"type": "alarm", "event": event.to_dict()})
