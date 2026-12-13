from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.settings import Settings
from ml.violation import Detection


class FakeDetector:
    name = "fake"

    def __init__(self, detections: list[Detection] | None = None):
        self.detections = detections if detections is not None else [
            Detection(cls=1, conf=0.9, box=(40.0, 20.0, 60.0, 40.0)),
            Detection(cls=0, conf=0.8, box=(100.0, 20.0, 120.0, 40.0)),
        ]
        self.calls = 0

    def predict(self, image: np.ndarray) -> list[Detection]:
        self.calls += 1
        return list(self.detections)


class FakeVehicles:
    def __init__(self, boxes=None):
        self.boxes = boxes if boxes is not None else [(30.0, 40.0, 75.0, 90.0)]

    def predict(self, image: np.ndarray):
        return list(self.boxes)


def write_video(path: Path, frames: int = 20, size: tuple[int, int] = (160, 120)) -> Path:
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), 10.0, size)
    for i in range(frames):
        frame = np.full((size[1], size[0], 3), (i * 10) % 255, dtype=np.uint8)
        cv2.circle(frame, (50, 30), 10, (0, 0, 255), -1)
        writer.write(frame)
    writer.release()
    return path


@pytest.fixture
def video(tmp_path: Path) -> Path:
    return write_video(tmp_path / "clip.avi")


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        model_path=str(tmp_path / "missing.onnx"),
        track_window=3,
        track_min_hits=2,
        target_fps=20.0,
        rider_filter=False,
        data_dir=tmp_path / "data",
        samples_dir=tmp_path / "samples",
    )


@pytest.fixture
def client(settings: Settings):
    with TestClient(create_app(settings, detector=FakeDetector())) as c:
        yield c


@pytest.fixture
def rider_client(settings: Settings):
    with TestClient(create_app(settings, detector=FakeDetector(), vehicles=FakeVehicles())) as c:
        yield c


@pytest.fixture
def bare_client(settings: Settings):
    with TestClient(create_app(settings)) as c:
        yield c
