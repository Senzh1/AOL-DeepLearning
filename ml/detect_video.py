import argparse
import csv
import math
from collections import deque
from pathlib import Path

import cv2
import numpy as np

from ml.alarm import AlarmConfig, AlarmStatus, Detection, TemporalAlarm
from ml.config import CLASSES, FIRE, SMOKE

BOX_COLORS = {SMOKE: (160, 160, 160), FIRE: (0, 69, 255)}
CLASS_LABELS = {SMOKE: "asap", FIRE: "api"}
LEVEL_TEXT = {"aman": "AMAN", "waspada": "WASPADA", "alarm": "ALARM"}
LEVEL_COLORS = {"aman": (60, 160, 60), "waspada": (0, 190, 240), "alarm": (0, 0, 220)}
LEVEL_RANK = {"aman": 0, "waspada": 1, "alarm": 2}
EVENT_FIELDS = ("time_s", "frame", "class", "conf")
FALLBACK_FPS = 25.0


def parse_source(source: str):
    text = str(source).strip()
    return int(text) if text.isdigit() else text


def valid_fps(value) -> float:
    try:
        fps = float(value)
    except (TypeError, ValueError):
        return FALLBACK_FPS
    if not math.isfinite(fps) or fps <= 0 or fps > 1000:
        return FALLBACK_FPS
    return fps


def sample_step(source_fps: float, target_fps: float) -> int:
    if target_fps <= 0:
        return 1
    return max(1, round(valid_fps(source_fps) / target_fps))


def to_numpy(value) -> np.ndarray:
    if hasattr(value, "detach"):
        value = value.detach()
    if hasattr(value, "cpu"):
        value = value.cpu()
    if hasattr(value, "numpy"):
        value = value.numpy()
    return np.asarray(value)


def detections_from_result(result) -> list[Detection]:
    boxes = getattr(result, "boxes", None)
    if boxes is None or len(boxes) == 0:
        return []
    classes = to_numpy(boxes.cls).reshape(-1).astype(int)
    confs = to_numpy(boxes.conf).reshape(-1).astype(float)
    coords = to_numpy(boxes.xyxy).reshape(-1, 4).astype(float)
    return [
        Detection(int(c), float(p), tuple(float(v) for v in xyxy))
        for c, p, xyxy in zip(classes, confs, coords)
        if 0 <= c < len(CLASSES)
    ]


def draw_detections(frame: np.ndarray, detections: list[Detection]) -> np.ndarray:
    height, width = frame.shape[:2]
    thickness = max(2, round(min(height, width) / 300))
    scale = max(0.4, min(height, width) / 900)
    for det in detections:
        color = BOX_COLORS.get(det.cls, (255, 255, 255))
        x1, y1, x2, y2 = (int(round(v)) for v in det.box)
        x1, x2 = max(0, min(x1, width - 1)), max(0, min(x2, width - 1))
        y1, y2 = max(0, min(y1, height - 1)), max(0, min(y2, height - 1))
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, thickness)
        label = f"{CLASS_LABELS.get(det.cls, det.cls)} {det.conf:.2f}"
        (tw, th), base = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, scale, 1)
        top = y1 - th - base - 4 if y1 - th - base - 4 >= 0 else y1
        cv2.rectangle(frame, (x1, top), (x1 + tw + 6, top + th + base + 4), color, -1)
        cv2.putText(frame, label, (x1 + 3, top + th + 2), cv2.FONT_HERSHEY_SIMPLEX, scale, (0, 0, 0), 1, cv2.LINE_AA)
    return frame


def banner_text(status: AlarmStatus, window: int) -> str:
    parts = [f"{CLASS_LABELS[i]} {status.hits.get(name, 0)}/{window}" for i, name in enumerate(CLASSES)]
    return f"{LEVEL_TEXT[status.level]} | " + "  ".join(parts)


def draw_banner(frame: np.ndarray, status: AlarmStatus, window: int, time_s: float | None = None) -> np.ndarray:
    height, width = frame.shape[:2]
    bar = max(24, round(height * 0.08))
    scale = bar / 40
    cv2.rectangle(frame, (0, 0), (width, bar), LEVEL_COLORS[status.level], -1)
    text = banner_text(status, window)
    if time_s is not None:
        text = f"{text}  t={time_s:.1f}s"
    thickness = max(1, round(scale * 2))
    text_width = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, scale, thickness)[0][0]
    if text_width > width - 16:
        scale *= (width - 16) / text_width
        thickness = max(1, round(scale * 2))
    cv2.putText(frame, text, (8, int(bar * 0.7)), cv2.FONT_HERSHEY_SIMPLEX, scale, (255, 255, 255), thickness, cv2.LINE_AA)
    return frame


def open_events(path: Path | None):
    if path is None:
        return None, None
    path.parent.mkdir(parents=True, exist_ok=True)
    new = not path.exists() or path.stat().st_size == 0
    handle = path.open("a", newline="")
    writer = csv.writer(handle)
    if new:
        writer.writerow(EVENT_FIELDS)
    return handle, writer


def open_writer(path: Path, fps: float, frame: np.ndarray) -> cv2.VideoWriter:
    path.parent.mkdir(parents=True, exist_ok=True)
    height, width = frame.shape[:2]
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), fps, (width, height))
    if not writer.isOpened():
        raise RuntimeError(f"cannot write video to {path}")
    return writer


def run(
    model,
    source,
    out: Path | None = None,
    conf: float = 0.35,
    imgsz: int = 640,
    fps: float = 4.0,
    window: int = 10,
    min_hits: int = 6,
    cooldown_s: float = 30.0,
    events: Path | None = None,
    show: bool = False,
) -> dict:
    alarm = TemporalAlarm(AlarmConfig(conf=conf, window=window, min_hits=min_hits, cooldown_s=cooldown_s))
    capture = cv2.VideoCapture(source)
    if not capture.isOpened():
        raise RuntimeError(f"cannot open source {source}")
    source_fps = valid_fps(capture.get(cv2.CAP_PROP_FPS))
    step = sample_step(source_fps, fps)
    recent = {i: deque(maxlen=window) for i in range(len(CLASSES))}
    handle, csv_writer = open_events(events)
    video_writer = None
    alarms = []
    worst = "aman"
    frame_index = processed = 0
    try:
        while True:
            ok, frame = capture.read()
            if not ok:
                break
            index = frame_index
            frame_index += 1
            if index % step:
                continue
            processed += 1
            time_s = index / source_fps
            results = model.predict(frame, conf=conf, imgsz=imgsz, verbose=False)
            detections = [d for d in detections_from_result(results[0]) if d.conf >= conf] if results else []
            for i in recent:
                recent[i].append(max((d.conf for d in detections if d.cls == i), default=0.0))
            status = alarm.update(detections, time_s)
            if LEVEL_RANK[status.level] > LEVEL_RANK[worst]:
                worst = status.level
            for name in status.triggered:
                cls = CLASSES.index(name)
                event = {"time_s": round(time_s, 3), "frame": index, "class": name, "conf": round(max(recent[cls]), 4)}
                alarms.append(event)
                if csv_writer is not None:
                    csv_writer.writerow([event[k] for k in EVENT_FIELDS])
                    handle.flush()
            draw_detections(frame, detections)
            draw_banner(frame, status, window, time_s)
            if out is not None:
                if video_writer is None:
                    video_writer = open_writer(out, source_fps / step, frame)
                video_writer.write(frame)
            if show:
                cv2.imshow("deteksi asap dan api", frame)
                if (cv2.waitKey(1) & 0xFF) in (ord("q"), 27):
                    break
    finally:
        capture.release()
        if video_writer is not None:
            video_writer.release()
        if handle is not None:
            handle.close()
        if show:
            cv2.destroyAllWindows()
    first = {name: next((e["time_s"] for e in alarms if e["class"] == name), None) for name in CLASSES}
    return {
        "source_fps": source_fps,
        "step": step,
        "frames_read": frame_index,
        "frames_processed": processed,
        "duration_s": round(frame_index / source_fps, 3),
        "max_level": worst,
        "alarms": alarms,
        "first_alarm_s": alarms[0]["time_s"] if alarms else None,
        "first_alarm_by_class": first,
    }


def format_summary(summary: dict) -> str:
    first = summary["first_alarm_s"]
    lines = [
        f"frames read      : {summary['frames_read']} ({summary['duration_s']:.1f}s at {summary['source_fps']:.1f} fps)",
        f"frames processed : {summary['frames_processed']} (every {summary['step']} frame)",
        f"highest level    : {LEVEL_TEXT[summary['max_level']]}",
        f"alarm events     : {len(summary['alarms'])}",
        f"time to detect   : {f'{first:.2f}s' if first is not None else 'no alarm'}",
    ]
    for name, t in summary["first_alarm_by_class"].items():
        lines.append(f"  first {name:<5}    : {f'{t:.2f}s' if t is not None else '-'}")
    return "\n".join(lines)


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Smoke and fire alarm on a video, stream or webcam")
    parser.add_argument("--weights", required=True)
    parser.add_argument("--source", required=True)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--conf", type=float, default=0.35)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--fps", type=float, default=4.0)
    parser.add_argument("--window", type=int, default=10)
    parser.add_argument("--min-hits", type=int, default=6)
    parser.add_argument("--cooldown", type=float, default=30.0)
    parser.add_argument("--events", type=Path)
    parser.add_argument("--show", action="store_true")
    return parser.parse_args(argv)


def main(argv=None) -> dict:
    args = parse_args(argv)
    from ultralytics import YOLO

    model = YOLO(args.weights)
    summary = run(
        model,
        parse_source(args.source),
        out=args.out,
        conf=args.conf,
        imgsz=args.imgsz,
        fps=args.fps,
        window=args.window,
        min_hits=args.min_hits,
        cooldown_s=args.cooldown,
        events=args.events,
        show=args.show,
    )
    print(format_summary(summary))
    return summary


if __name__ == "__main__":
    main()
