import csv

import cv2
import numpy as np
import pytest

from ml import detect_video as dv
from ml.alarm import AlarmStatus, Detection
from ml.config import FIRE, SMOKE


class FakeTensor:
    def __init__(self, values):
        self.values = np.asarray(values, dtype=np.float32)

    def cpu(self):
        return self

    def numpy(self):
        return self.values

    def reshape(self, *shape):
        return FakeTensor(self.values.reshape(*shape))


class FakeBoxes:
    def __init__(self, rows):
        self.rows = rows
        self.cls = FakeTensor([r[0] for r in rows])
        self.conf = FakeTensor([r[1] for r in rows])
        self.xyxy = FakeTensor([r[2] for r in rows]).reshape(-1, 4) if rows else FakeTensor(np.zeros((0, 4)))

    def __len__(self):
        return len(self.rows)


class FakeResult:
    def __init__(self, rows):
        self.boxes = FakeBoxes(rows)


class FakeModel:
    def __init__(self, schedule):
        self.schedule = schedule
        self.calls = []

    def predict(self, frame, conf, imgsz, verbose):
        self.calls.append((frame.shape, conf, imgsz, verbose))
        return [FakeResult(self.schedule(len(self.calls) - 1))]


def write_video(path, frames=40, fps=20.0, size=(96, 64)):
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), fps, size)
    assert writer.isOpened()
    for i in range(frames):
        frame = np.full((size[1], size[0], 3), (i * 5) % 255, dtype=np.uint8)
        writer.write(frame)
    writer.release()
    return path


def count_frames(path):
    capture = cv2.VideoCapture(str(path))
    n = 0
    while capture.read()[0]:
        n += 1
    capture.release()
    return n


@pytest.mark.parametrize(
    "source_fps,target,expected",
    [(30, 4, 8), (25, 4, 6), (20, 4, 5), (4, 4, 1), (2, 4, 1), (30, 0, 1), (0, 5, 5), (float("nan"), 5, 5), (30, 30, 1)],
)
def test_sample_step(source_fps, target, expected):
    assert dv.sample_step(source_fps, target) == expected


def test_parse_source():
    assert dv.parse_source("0") == 0
    assert dv.parse_source(" 2 ") == 2
    assert dv.parse_source("rtsp://cam/stream") == "rtsp://cam/stream"
    assert dv.parse_source("clip.mp4") == "clip.mp4"


def test_detections_from_result():
    result = FakeResult([(1, 0.9, (1, 2, 30, 40)), (0, 0.4, (5, 5, 10, 10)), (7, 0.99, (0, 0, 1, 1))])
    dets = dv.detections_from_result(result)
    assert dets == [
        Detection(FIRE, pytest.approx(0.9), (1.0, 2.0, 30.0, 40.0)),
        Detection(SMOKE, pytest.approx(0.4), (5.0, 5.0, 10.0, 10.0)),
    ]
    assert all(isinstance(d.cls, int) and isinstance(d.conf, float) for d in dets)


def test_detections_from_empty_result():
    assert dv.detections_from_result(FakeResult([])) == []

    class NoBoxes:
        boxes = None

    assert dv.detections_from_result(NoBoxes()) == []


def test_draw_detections_colors():
    frame = np.zeros((100, 100, 3), dtype=np.uint8)
    dets = [Detection(SMOKE, 0.5, (10, 40, 40, 90)), Detection(FIRE, 0.8, (55, 40, 95, 90))]
    out = dv.draw_detections(frame, dets)
    assert out is frame
    assert tuple(frame[90, 20]) == dv.BOX_COLORS[SMOKE]
    assert tuple(frame[90, 70]) == dv.BOX_COLORS[FIRE]
    assert tuple(frame[70, 25]) == (0, 0, 0)


def test_draw_detections_clips_boxes_outside_frame():
    frame = np.zeros((50, 50, 3), dtype=np.uint8)
    dv.draw_detections(frame, [Detection(FIRE, 0.7, (-20, -20, 500, 500))])
    assert frame.any()


@pytest.mark.parametrize("level", ["aman", "waspada", "alarm"])
def test_draw_banner(level):
    frame = np.zeros((120, 200, 3), dtype=np.uint8)
    status = AlarmStatus(level=level, hits={"smoke": 1, "fire": 2})
    dv.draw_banner(frame, status, 10, 1.5)
    assert tuple(frame[1, 199]) == dv.LEVEL_COLORS[level]
    assert not frame[110:].any()
    assert dv.banner_text(status, 10).startswith(dv.LEVEL_TEXT[level])


def test_banner_text_indonesian():
    text = dv.banner_text(AlarmStatus(level="alarm", hits={"smoke": 6, "fire": 0}), 10)
    assert text == "ALARM | asap 6/10  api 0/10"


def test_run_with_fake_model(tmp_path):
    video = write_video(tmp_path / "clip.mp4", frames=40, fps=20.0)
    model = FakeModel(lambda i: [(FIRE, 0.8, (10, 10, 40, 40))] if i >= 2 else [(FIRE, 0.1, (10, 10, 40, 40))])
    out = tmp_path / "out" / "annotated.mp4"
    events = tmp_path / "events.csv"

    summary = dv.run(model, str(video), out=out, conf=0.35, imgsz=320, fps=4, window=4, min_hits=3, events=events)

    assert summary["step"] == 5
    assert summary["frames_read"] == 40
    assert summary["frames_processed"] == 8
    assert len(model.calls) == 8
    assert model.calls[0] == ((64, 96, 3), 0.35, 320, False)
    assert summary["max_level"] == "alarm"
    assert summary["first_alarm_s"] == pytest.approx(1.0)
    assert summary["first_alarm_by_class"] == {"smoke": None, "fire": pytest.approx(1.0)}
    assert len(summary["alarms"]) == 1
    assert count_frames(out) == 8

    with events.open(newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert rows == [{"time_s": "1.0", "frame": "20", "class": "fire", "conf": "0.8"}]

    dv.run(model, str(video), conf=0.35, fps=4, window=4, min_hits=3, events=events)
    with events.open(newline="") as handle:
        lines = handle.read().splitlines()
    assert lines[0] == "time_s,frame,class,conf"
    assert len(lines) == 3


def test_run_without_alarm(tmp_path):
    video = write_video(tmp_path / "clip.mp4", frames=20, fps=10.0)
    summary = dv.run(FakeModel(lambda i: []), str(video), fps=10, window=3, min_hits=2)
    assert summary["frames_processed"] == 20
    assert summary["max_level"] == "aman"
    assert summary["first_alarm_s"] is None
    text = dv.format_summary(summary)
    assert "no alarm" in text and "AMAN" in text


def test_run_bad_source(tmp_path):
    with pytest.raises(RuntimeError):
        dv.run(FakeModel(lambda i: []), str(tmp_path / "missing.mp4"))


def test_parse_args_defaults():
    args = dv.parse_args(["--weights", "w.pt", "--source", "0"])
    assert (args.conf, args.imgsz, args.fps, args.window, args.min_hits, args.show) == (0.35, 640, 4.0, 10, 6, False)
    assert args.out is None and args.events is None
