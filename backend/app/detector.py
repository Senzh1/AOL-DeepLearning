import logging
import threading
import time
from pathlib import Path
from typing import Protocol

import numpy as np

from ml.alarm import Detection
from ml.config import CLASSES

log = logging.getLogger("backend.detector")


class Detector(Protocol):
    name: str

    def predict(self, image: np.ndarray) -> list[Detection]: ...


class YoloDetector:
    def __init__(self, path: str, conf: float, imgsz: int):
        from ultralytics import YOLO

        self.name = path
        self.conf = conf
        self.imgsz = imgsz
        self.model = YOLO(path)
        self.class_map = self._class_map(self.model.names)

    @staticmethod
    def _class_map(names: dict[int, str]) -> dict[int, int]:
        by_name = {i: CLASSES.index(n.lower()) for i, n in names.items() if n.lower() in CLASSES}
        if by_name:
            return by_name
        return {i: i for i in range(len(CLASSES)) if i in names}

    def predict(self, image: np.ndarray) -> list[Detection]:
        result = self.model.predict(image, conf=self.conf, imgsz=self.imgsz, verbose=False)[0]
        boxes = result.boxes
        if boxes is None or len(boxes) == 0:
            return []
        out = []
        for cls, conf, box in zip(boxes.cls.tolist(), boxes.conf.tolist(), boxes.xyxy.tolist()):
            mapped = self.class_map.get(int(cls))
            if mapped is not None:
                out.append(Detection(cls=mapped, conf=float(conf), box=tuple(float(v) for v in box)))
        return out


class SharedDetector:
    def __init__(self, detector: Detector):
        self.detector = detector
        self.lock = threading.Lock()

    @property
    def name(self) -> str:
        return self.detector.name

    def predict(self, image: np.ndarray) -> tuple[list[Detection], float]:
        with self.lock:
            start = time.perf_counter()
            detections = self.detector.predict(image)
            ms = (time.perf_counter() - start) * 1000.0
        return detections, ms


def model_candidates(model_path: str) -> list[str]:
    path = Path(model_path)
    candidates = [model_path]
    if path.suffix == ".onnx":
        candidates.append(str(path.with_suffix(".pt")))
    return candidates


def load_detector(model_path: str, conf: float, imgsz: int) -> SharedDetector | None:
    for candidate in model_candidates(model_path):
        path = Path(candidate)
        downloadable = path.parent == Path(".") and path.name.startswith("yolo")
        if not path.is_file() and not downloadable:
            continue
        try:
            detector = YoloDetector(candidate, conf, imgsz)
            detector.predict(np.zeros((imgsz, imgsz, 3), dtype=np.uint8))
        except Exception as exc:
            log.warning("could not load model %s: %s", candidate, exc)
            continue
        log.info("model loaded from %s", candidate)
        return SharedDetector(detector)
    log.warning("no model available at %s, detection disabled", model_path)
    return None
