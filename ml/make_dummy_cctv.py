import argparse
import re
from datetime import datetime, timedelta
from pathlib import Path

import cv2
import numpy as np

from ml.config import DATA_DIR, IMAGE_EXTENSIONS, ROOT

FRAME_NAME = re.compile(r"^image-(?P<idx>\d+)-")
SIZE = (1280, 576)


def frame_index(path: Path) -> int | None:
    match = FRAME_NAME.match(path.name)
    return int(match.group("idx")) if match else None


def ordered_frames(src: Path) -> list[Path]:
    frames = [(frame_index(p), p) for p in src.rglob("*") if p.suffix.lower() in IMAGE_EXTENSIONS]
    return [p for i, p in sorted((i, p) for i, p in frames if i is not None)]


def thumbnail(image: np.ndarray) -> np.ndarray:
    gray = cv2.cvtColor(cv2.resize(image, (64, 32)), cv2.COLOR_BGR2GRAY)
    return gray.astype(np.float32)


def split_scenes(paths: list[Path], threshold: float = 28.0) -> list[list[Path]]:
    scenes: list[list[Path]] = []
    previous = None
    for path in paths:
        image = cv2.imread(str(path))
        if image is None:
            continue
        thumb = thumbnail(image)
        if previous is None or float(np.mean(np.abs(thumb - previous))) > threshold:
            scenes.append([])
        scenes[-1].append(path)
        previous = thumb
    return scenes


def overlay(frame: np.ndarray, title: str, moment: datetime, blink: bool) -> np.ndarray:
    height, width = frame.shape[:2]
    cv2.rectangle(frame, (0, height - 34), (width, height), (0, 0, 0), -1)
    text = f"{title}   {moment:%d-%m-%Y %H:%M:%S}"
    cv2.putText(frame, text, (12, height - 11), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1, cv2.LINE_AA)
    if blink:
        cv2.circle(frame, (width - 70, height - 17), 7, (0, 0, 255), -1)
    cv2.putText(frame, "REC", (width - 56, height - 11), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
    return frame


def write_video(paths: list[Path], out: Path, title: str, fps: int, hold: int, start: datetime) -> int:
    out.parent.mkdir(parents=True, exist_ok=True)
    writer = cv2.VideoWriter(str(out), cv2.VideoWriter_fourcc(*"mp4v"), fps, SIZE)
    if not writer.isOpened():
        raise RuntimeError(f"cannot write {out}")
    count = 0
    previous = None
    try:
        for path in paths:
            image = cv2.imread(str(path))
            if image is None:
                continue
            current = cv2.resize(image, SIZE, interpolation=cv2.INTER_AREA)
            for step in range(hold):
                if previous is not None and step == 0:
                    frame = cv2.addWeighted(previous, 0.5, current, 0.5, 0)
                else:
                    frame = current.copy()
                moment = start + timedelta(seconds=count / fps)
                writer.write(overlay(frame, title, moment, (count // fps) % 2 == 0))
                count += 1
            previous = current
    finally:
        writer.release()
    return count


def main(argv=None) -> list[Path]:
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", type=Path, default=DATA_DIR / "helmet")
    parser.add_argument("--out", type=Path, default=ROOT / "samples")
    parser.add_argument("--cameras", type=int, default=3)
    parser.add_argument("--min-frames", type=int, default=20)
    parser.add_argument("--fps", type=int, default=8)
    parser.add_argument("--hold", type=int, default=8)
    args = parser.parse_args(argv)
    scenes = [s for s in split_scenes(ordered_frames(args.src)) if len(s) >= args.min_frames]
    scenes = sorted(scenes, key=len, reverse=True)[: args.cameras]
    written = []
    start = datetime(2026, 12, 13, 7, 30, 0)
    for number, scene in enumerate(scenes, start=1):
        target = args.out / f"cctv_jalan_{number}.mp4"
        frames = write_video(scene, target, f"CAM-{number:02d} JALAN RAYA", args.fps, args.hold, start)
        print(f"{target.name}: {len(scene)} images, {frames / args.fps:.0f}s")
        written.append(target)
    return written


if __name__ == "__main__":
    main()
