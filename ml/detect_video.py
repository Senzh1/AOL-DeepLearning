import argparse
import csv
import math
from pathlib import Path

import cv2
import numpy as np

from ml.config import CLASSES, NO_HELM
from ml.violation import Detection, FrameStatus, ViolationConfig, ViolationTracker, evidence_box, rider_flags

HELM_COLOR = (80, 175, 60)
NO_HELM_COLOR = (40, 40, 225)
OTHER_COLOR = (150, 150, 150)
LEVEL_COLORS = {"aman": (60, 160, 60), "waspada": (0, 190, 240), "pelanggaran": (0, 0, 220)}
LEVEL_RANK = {"aman": 0, "waspada": 1, "pelanggaran": 2}
EVENT_FIELDS = ("time_s", "frame", "track_id", "conf", "evidence")
FALLBACK_FPS = 25.0
MOTORCYCLE = 3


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


def boxes_from_result(result) -> list[tuple[float, float, float, float]]:
    boxes = getattr(result, "boxes", None)
    if boxes is None or len(boxes) == 0:
        return []
    return [tuple(float(v) for v in xyxy) for xyxy in to_numpy(boxes.xyxy).reshape(-1, 4)]


def draw_detections(frame: np.ndarray, detections: list[Detection], riders: list[bool]) -> np.ndarray:
    height, width = frame.shape[:2]
    thickness = max(2, round(min(height, width) / 300))
    scale = max(0.4, min(height, width) / 1200)
    for det, rider in zip(detections, riders):
        if not rider:
            color, label = OTHER_COLOR, "bukan pengendara"
        elif det.cls == NO_HELM:
            color, label = NO_HELM_COLOR, f"tanpa helm {det.conf:.2f}"
        else:
            color, label = HELM_COLOR, f"helm {det.conf:.2f}"
        x1, y1, x2, y2 = (int(round(v)) for v in det.box)
        x1, x2 = max(0, min(x1, width - 1)), max(0, min(x2, width - 1))
        y1, y2 = max(0, min(y1, height - 1)), max(0, min(y2, height - 1))
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, thickness)
        (tw, th), base = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, scale, 1)
        top = y1 - th - base - 4 if y1 - th - base - 4 >= 0 else y1
        cv2.rectangle(frame, (x1, top), (x1 + tw + 6, top + th + base + 4), color, -1)
        cv2.putText(frame, label, (x1 + 3, top + th + 2), cv2.FONT_HERSHEY_SIMPLEX, scale, (255, 255, 255), 1, cv2.LINE_AA)
    return frame


def banner_text(status: FrameStatus) -> str:
    return (
        f"{status.level.upper()} | pengendara {status.riders}  helm {status.helm}"
        f"  tanpa helm {status.no_helm}  pelanggaran {status.total}"
    )


def draw_banner(frame: np.ndarray, status: FrameStatus, time_s: float | None = None) -> np.ndarray:
    height, width = frame.shape[:2]
    bar = max(24, round(height * 0.06))
    scale = bar / 40
    cv2.rectangle(frame, (0, 0), (width, bar), LEVEL_COLORS[status.level], -1)
    text = banner_text(status)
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
    rider_model=None,
    out: Path | None = None,
    evidence_dir: Path | None = None,
    conf: float = 0.4,
    imgsz: int = 1280,
    fps: float = 2.0,
    window: int = 6,
    min_hits: int = 3,
    max_missed: int = 4,
    events: Path | None = None,
    show: bool = False,
) -> dict:
    tracker = ViolationTracker(ViolationConfig(conf=conf, window=window, min_hits=min_hits, max_missed=max_missed))
    capture = cv2.VideoCapture(source)
    if not capture.isOpened():
        raise RuntimeError(f"cannot open source {source}")
    source_fps = valid_fps(capture.get(cv2.CAP_PROP_FPS))
    step = sample_step(source_fps, fps)
    handle, csv_writer = open_events(events)
    if evidence_dir is not None:
        evidence_dir.mkdir(parents=True, exist_ok=True)
    video_writer = None
    found = []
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
            detections = detections_from_result(results[0]) if results else []
            if rider_model is not None and detections:
                bikes = rider_model.predict(frame, classes=[MOTORCYCLE], conf=0.25, verbose=False)
                riders = rider_flags(detections, boxes_from_result(bikes[0]) if bikes else [])
            else:
                riders = [True] * len(detections)
            status = tracker.update([d for d, r in zip(detections, riders) if r])
            if LEVEL_RANK[status.level] > LEVEL_RANK[worst]:
                worst = status.level
            for violation in status.violations:
                saved = ""
                if evidence_dir is not None:
                    x1, y1, x2, y2 = evidence_box(violation.box, frame.shape[1], frame.shape[0])
                    target = evidence_dir / f"pelanggaran_{violation.track_id:04d}.jpg"
                    cv2.imwrite(str(target), frame[y1:y2, x1:x2])
                    saved = str(target)
                event = {
                    "time_s": round(time_s, 3),
                    "frame": index,
                    "track_id": violation.track_id,
                    "conf": round(violation.conf, 4),
                    "evidence": saved,
                }
                found.append(event)
                if csv_writer is not None:
                    csv_writer.writerow([event[k] for k in EVENT_FIELDS])
                    handle.flush()
            draw_detections(frame, detections, riders)
            draw_banner(frame, status, time_s)
            if out is not None:
                if video_writer is None:
                    video_writer = open_writer(out, source_fps / step, frame)
                video_writer.write(frame)
            if show:
                cv2.imshow("tilang helm", frame)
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
    return {
        "source_fps": source_fps,
        "step": step,
        "frames_read": frame_index,
        "frames_processed": processed,
        "duration_s": round(frame_index / source_fps, 3),
        "max_level": worst,
        "violations": found,
        "first_violation_s": found[0]["time_s"] if found else None,
    }


def format_summary(summary: dict) -> str:
    first = summary["first_violation_s"]
    return "\n".join([
        f"frames read      : {summary['frames_read']} ({summary['duration_s']:.1f}s at {summary['source_fps']:.1f} fps)",
        f"frames processed : {summary['frames_processed']} (every {summary['step']} frame)",
        f"highest level    : {summary['max_level'].upper()}",
        f"violations       : {len(summary['violations'])}",
        f"first violation  : {f'{first:.2f}s' if first is not None else '-'}",
    ])


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Helmet violation detection on a video, stream or webcam")
    parser.add_argument("--weights", required=True)
    parser.add_argument("--source", required=True)
    parser.add_argument("--rider-weights", default="yolo11n.pt")
    parser.add_argument("--no-rider-filter", action="store_true")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--evidence", type=Path)
    parser.add_argument("--conf", type=float, default=0.4)
    parser.add_argument("--imgsz", type=int, default=1280)
    parser.add_argument("--fps", type=float, default=2.0)
    parser.add_argument("--window", type=int, default=6)
    parser.add_argument("--min-hits", type=int, default=3)
    parser.add_argument("--max-missed", type=int, default=4)
    parser.add_argument("--events", type=Path)
    parser.add_argument("--show", action="store_true")
    return parser.parse_args(argv)


def main(argv=None) -> dict:
    args = parse_args(argv)
    from ultralytics import YOLO

    model = YOLO(args.weights, task="detect")
    rider_model = None if args.no_rider_filter else YOLO(args.rider_weights, task="detect")
    summary = run(
        model,
        parse_source(args.source),
        rider_model=rider_model,
        out=args.out,
        evidence_dir=args.evidence,
        conf=args.conf,
        imgsz=args.imgsz,
        fps=args.fps,
        window=args.window,
        min_hits=args.min_hits,
        max_missed=args.max_missed,
        events=args.events,
        show=args.show,
    )
    print(format_summary(summary))
    return summary


if __name__ == "__main__":
    main()
