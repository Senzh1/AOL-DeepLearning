import logging
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol

import numpy as np

from ml.config import CLASSES
from ml.violation import Box, Detection, rider_flags

log = logging.getLogger("backend.detector")

MOTORCYCLE_NAMES = frozenset({"motorcycle", "motorbike"})


class Detector(Protocol):
    name: str

    def predict(self, image: np.ndarray) -> list[Detection]: ...


class VehicleDetector(Protocol):
    def predict(self, image: np.ndarray) -> list[Box]: ...


@dataclass
class Analysis:
    detections: list[Detection]
    riders: list[bool]
    motorcycles: list[Box] = field(default_factory=list)
    ms: float = 0.0

    def rider_detections(self) -> list[Detection]:
        return [d for d, rider in zip(self.detections, self.riders) if rider]


def normalize(name: str) -> str:
    return str(name).strip().lower().replace("-", "_").replace(" ", "_")


def class_map(names: dict[int, str]) -> dict[int, int]:
    by_name = {i: CLASSES.index(normalize(n)) for i, n in names.items() if normalize(n) in CLASSES}
    if by_name:
        return by_name
    return {i: i for i in range(len(CLASSES)) if i in names}


def boxes_of(result):
    boxes = result.boxes
    if boxes is None or len(boxes) == 0:
        return []
    return list(zip(boxes.cls.tolist(), boxes.conf.tolist(), boxes.xyxy.tolist()))


class YoloDetector:
    def __init__(self, path: str, conf: float, imgsz: int):
        from ultralytics import YOLO

        self.name = path
        self.conf = conf
        self.imgsz = imgsz
        self.model = YOLO(path, task="detect")
        self.class_map = class_map(self.model.names)

    def predict(self, image: np.ndarray) -> list[Detection]:
        result = self.model.predict(image, conf=self.conf, imgsz=self.imgsz, verbose=False)[0]
        out = []
        for cls, conf, box in boxes_of(result):
            mapped = self.class_map.get(int(cls))
            if mapped is not None:
                out.append(Detection(cls=mapped, conf=float(conf), box=tuple(float(v) for v in box)))
        return out


class MotorcycleDetector:
    def __init__(self, path: str, conf: float, imgsz: int = 960):
        from ultralytics import YOLO

        self.conf = conf
        self.imgsz = imgsz
        self.model = YOLO(path, task="detect")
        self.classes = [i for i, n in self.model.names.items() if normalize(n) in MOTORCYCLE_NAMES]
        if not self.classes:
            raise ValueError(f"{path} has no motorcycle class")

    def predict(self, image: np.ndarray) -> list[Box]:
        result = self.model.predict(image, conf=self.conf, imgsz=self.imgsz, classes=self.classes, verbose=False)[0]
        return [tuple(float(v) for v in box) for _, _, box in boxes_of(result)]


class SharedDetector:
    def __init__(self, detector: Detector, vehicles: VehicleDetector | None = None):
        self.detector = detector
        self.vehicles = vehicles
        self.lock = threading.Lock()

    @property
    def name(self) -> str:
        return self.detector.name

    @property
    def rider_filter(self) -> bool:
        return self.vehicles is not None

    def analyze(self, image: np.ndarray) -> Analysis:
        with self.lock:
            start = time.perf_counter()
            detections = self.detector.predict(image)
            if self.vehicles is not None and detections:
                motorcycles = self.vehicles.predict(image)
                riders = rider_flags(detections, motorcycles)
            else:
                motorcycles = []
                riders = [True] * len(detections)
            ms = (time.perf_counter() - start) * 1000.0
        return Analysis(detections, riders, motorcycles, ms)


def model_candidates(model_path: str) -> list[str]:
    path = Path(model_path)
    candidates = [model_path]
    if path.suffix == ".onnx":
        candidates.append(str(path.with_suffix(".pt")))
    return candidates


def downloadable(path: Path) -> bool:
    return path.parent == Path(".") and path.name.startswith("yolo")


def load_detector(model_path: str, conf: float, imgsz: int) -> Detector | None:
    for candidate in model_candidates(model_path):
        path = Path(candidate)
        if not path.is_file() and not downloadable(path):
            continue
        try:
            detector = YoloDetector(candidate, conf, imgsz)
            detector.predict(np.zeros((imgsz // 2, imgsz, 3), dtype=np.uint8))
        except Exception as exc:
            log.warning("could not load model %s: %s", candidate, exc)
            continue
        log.info("helmet model loaded from %s", candidate)
        return detector
    log.warning("no helmet model available at %s, detection disabled", model_path)
    return None


def load_vehicles(model_path: str, conf: float) -> VehicleDetector | None:
    path = Path(model_path)
    if not path.is_file() and not downloadable(path):
        log.warning("rider model %s not found, rider filter disabled", model_path)
        return None
    try:
        vehicles = MotorcycleDetector(model_path, conf)
        vehicles.predict(np.zeros((480, 960, 3), dtype=np.uint8))
    except Exception as exc:
        log.warning("could not load rider model %s: %s", model_path, exc)
        return None
    log.info("rider filter loaded from %s", model_path)
    return vehicles


def load_shared(settings) -> SharedDetector | None:
    detector = load_detector(settings.model_path, settings.conf, settings.imgsz)
    if detector is None:
        return None
    vehicles = load_vehicles(settings.rider_model, settings.rider_conf) if settings.rider_filter else None
    return SharedDetector(detector, vehicles)
