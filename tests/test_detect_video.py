import csv
from pathlib import Path
from types import SimpleNamespace

import cv2
import numpy as np
import pytest

from ml.config import HELM, NO_HELM
from ml.detect_video import (
    FALLBACK_FPS,
    banner_text,
    detections_from_result,
    draw_banner,
    draw_detections,
    format_summary,
    parse_args,
    parse_source,
    run,
    sample_step,
    valid_fps,
)
from ml.violation import Detection, FrameStatus


class Boxes:
    def __init__(self, rows):
        arr = np.array(rows, dtype=float).reshape(-1, 6)
        self.cls, self.conf, self.xyxy = arr[:, 0], arr[:, 1], arr[:, 2:6]

    def __len__(self):
        return len(self.cls)


class FakeModel:
    def __init__(self, rows):
        self.rows = rows
        self.calls = 0

    def predict(self, frame, **kwargs):
        self.calls += 1
        return [SimpleNamespace(boxes=Boxes(self.rows) if self.rows else None)]


def write_video(path: Path, frames: int = 12, fps: float = 4.0) -> Path:
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), fps, (160, 120))
    for i in range(frames):
        writer.write(np.full((120, 160, 3), i * 10, dtype=np.uint8))
    writer.release()
    return path


def test_parse_source():
    assert parse_source("0") == 0
    assert parse_source(" rtsp://x ") == "rtsp://x"


def test_valid_fps_and_step():
    assert valid_fps(30) == 30
    for bad in (None, "x", 0, -1, float("nan"), 5000):
        assert valid_fps(bad) == FALLBACK_FPS
    assert sample_step(30, 2) == 15
    assert sample_step(1, 4) == 1
    assert sample_step(30, 0) == 1


def test_detections_from_result_filters_unknown_classes():
    result = SimpleNamespace(boxes=Boxes([[1, 0.9, 0, 0, 10, 10], [7, 0.9, 0, 0, 5, 5]]))
    assert detections_from_result(result) == [Detection(1, 0.9, (0.0, 0.0, 10.0, 10.0))]
    assert detections_from_result(SimpleNamespace(boxes=None)) == []


def test_draw_functions_keep_shape():
    frame = np.zeros((120, 160, 3), dtype=np.uint8)
    dets = [Detection(NO_HELM, 0.9, (-5, -5, 50, 50)), Detection(HELM, 0.8, (60, 60, 200, 200)), Detection(NO_HELM, 0.7, (10, 70, 30, 90))]
    out = draw_detections(frame, dets, [True, True, False])
    assert out.shape == (120, 160, 3) and out.any()
    status = FrameStatus("pelanggaran", 2, 1, 1, 3)
    assert "PELANGGARAN" in banner_text(status) and "pelanggaran 3" in banner_text(status)
    draw_banner(frame, status, 1.5)


def test_run_records_one_violation_with_evidence(tmp_path: Path):
    video = write_video(tmp_path / "v.avi")
    model = FakeModel([[NO_HELM, 0.9, 40, 20, 60, 40]])
    events = tmp_path / "events.csv"
    summary = run(model, str(video), out=tmp_path / "out.mp4", evidence_dir=tmp_path / "bukti",
                  fps=4.0, window=3, min_hits=2, events=events)
    assert summary["frames_processed"] == 12
    assert summary["max_level"] == "pelanggaran"
    assert len(summary["violations"]) == 1
    assert summary["first_violation_s"] == pytest.approx(0.25)
    evidence = Path(summary["violations"][0]["evidence"])
    assert evidence.is_file() and cv2.imread(str(evidence)) is not None
    with events.open() as handle:
        rows = list(csv.DictReader(handle))
    assert len(rows) == 1 and rows[0]["track_id"] == "1"
    assert (tmp_path / "out.mp4").stat().st_size > 0
    assert "violations       : 1" in format_summary(summary)


def test_run_rider_filter_blocks_pedestrian(tmp_path: Path):
    video = write_video(tmp_path / "v.avi")
    model = FakeModel([[NO_HELM, 0.9, 40, 20, 60, 40]])
    summary = run(model, str(video), rider_model=FakeModel([]), fps=4.0, window=3, min_hits=2)
    assert summary["violations"] == [] and summary["max_level"] == "aman"
    bikes = FakeModel([[3, 0.9, 30, 40, 75, 90]])
    summary = run(model, str(video), rider_model=bikes, fps=4.0, window=3, min_hits=2)
    assert len(summary["violations"]) == 1


def test_run_helmet_only_is_safe(tmp_path: Path):
    video = write_video(tmp_path / "v.avi")
    summary = run(FakeModel([[HELM, 0.9, 40, 20, 60, 40]]), str(video), fps=2.0)
    assert summary["violations"] == [] and summary["max_level"] == "aman"
    assert summary["step"] == 2
    assert "first violation  : -" in format_summary(summary)


def test_run_bad_source(tmp_path: Path):
    with pytest.raises(RuntimeError):
        run(FakeModel([]), str(tmp_path / "none.mp4"))


def test_parse_args_defaults():
    args = parse_args(["--weights", "w.onnx", "--source", "0"])
    assert args.conf == 0.4 and args.imgsz == 1280 and args.fps == 2.0
    assert args.rider_weights == "yolo11n.pt" and args.no_rider_filter is False
