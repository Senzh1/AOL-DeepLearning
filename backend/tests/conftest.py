from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.settings import Settings
from ml.alarm import Detection


class FakeDetector:
    name = "fake"

    def __init__(self, detections: list[Detection] | None = None):
        self.detections = detections if detections is not None else [
            Detection(cls=1, conf=0.9, box=(10.0, 12.0, 60.0, 70.0)),
            Detection(cls=0, conf=0.2, box=(5.0, 5.0, 30.0, 30.0)),
        ]
        self.calls = 0

    def predict(self, image: np.ndarray) -> list[Detection]:
        self.calls += 1
        return list(self.detections)


def write_video(path: Path, frames: int = 20, size: tuple[int, int] = (160, 120)) -> Path:
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), 10.0, size)
    for i in range(frames):
        frame = np.full((size[1], size[0], 3), (i * 10) % 255, dtype=np.uint8)
        cv2.circle(frame, (20 + i * 5, 60), 15, (0, 0, 255), -1)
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
        alarm_window=3,
        alarm_min_hits=2,
        alarm_cooldown_s=60.0,
        target_fps=20.0,
        data_dir=tmp_path / "data",
        samples_dir=tmp_path / "samples",
    )


@pytest.fixture
def client(settings: Settings):
    with TestClient(create_app(settings, detector=FakeDetector())) as c:
        yield c


@pytest.fixture
def bare_client(settings: Settings):
    with TestClient(create_app(settings)) as c:
        yield c
