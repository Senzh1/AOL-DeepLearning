import argparse
import random
import re
from datetime import datetime, timedelta
from pathlib import Path

import cv2
import numpy as np

from ml.config import DATA_DIR, IMAGE_EXTENSIONS, ROOT

SCENE = re.compile(r"^(?P<kind>[a-z]+)_detected_var(?P<var>\d+)_img(?P<idx>\d+)$")


def group_scenes(folder: Path) -> dict[tuple[str, int], list[Path]]:
    scenes: dict[tuple[str, int], list[tuple[int, Path]]] = {}
    for path in folder.iterdir():
        if path.suffix.lower() not in IMAGE_EXTENSIONS:
            continue
        match = SCENE.match(path.stem)
        if not match:
            continue
        key = (match["kind"], int(match["var"]))
        scenes.setdefault(key, []).append((int(match["idx"]), path))
    return {key: [p for _, p in sorted(items)] for key, items in sorted(scenes.items())}


def cctv_look(frame: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    tinted = cv2.addWeighted(frame, 0.75, cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR), 0.25, 0)
    noise = rng.normal(0, 6, tinted.shape).astype(np.int16)
    return np.clip(tinted.astype(np.int16) + noise, 0, 255).astype(np.uint8)


def jitter(frame: np.ndarray, t: float, size: tuple[int, int]) -> np.ndarray:
    w, h = size
    zoom = 1.04 + 0.02 * np.sin(t * 0.7)
    dx = 6 * np.sin(t * 1.3)
    dy = 4 * np.cos(t * 1.1)
    matrix = cv2.getRotationMatrix2D((w / 2, h / 2), 0, zoom)
    matrix[:, 2] += (dx, dy)
    return cv2.warpAffine(frame, matrix, (w, h), borderMode=cv2.BORDER_REFLECT)


def overlay(frame: np.ndarray, camera: str, stamp: datetime) -> None:
    text = f"{camera}  {stamp:%Y-%m-%d %H:%M:%S}"
    cv2.putText(frame, text, (16, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 4, cv2.LINE_AA)
    cv2.putText(frame, text, (16, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.circle(frame, (frame.shape[1] - 30, 26), 7, (0, 0, 220), -1)
    cv2.putText(frame, "REC", (frame.shape[1] - 90, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2, cv2.LINE_AA)


def write_video(images: list[Path], out: Path, camera: str, fps: int, seconds_per_image: float,
                size: tuple[int, int], seed: int) -> int:
    rng = np.random.default_rng(seed)
    out.parent.mkdir(parents=True, exist_ok=True)
    writer = cv2.VideoWriter(str(out), cv2.VideoWriter_fourcc(*"mp4v"), fps, size)
    start = datetime(2026, 12, 12, 8, 0, 0)
    frames = 0
    per_image = max(1, int(fps * seconds_per_image))
    for path in images:
        base = cv2.resize(cv2.imread(str(path)), size, interpolation=cv2.INTER_AREA)
        for _ in range(per_image):
            t = frames / fps
            frame = cctv_look(jitter(base, t, size), rng)
            overlay(frame, camera, start + timedelta(seconds=t))
            writer.write(frame)
            frames += 1
    writer.release()
    return frames


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--src", type=Path, default=DATA_DIR / "cctv")
    p.add_argument("--out", type=Path, default=ROOT / "samples")
    p.add_argument("--scenes", type=int, default=4)
    p.add_argument("--fps", type=int, default=12)
    p.add_argument("--seconds", type=float, default=2.5)
    p.add_argument("--width", type=int, default=960)
    p.add_argument("--height", type=int, default=540)
    p.add_argument("--seed", type=int, default=7)
    args = p.parse_args()

    folder = next(args.src.rglob("images"))
    scenes = group_scenes(folder)
    random.seed(args.seed)
    size = (args.width, args.height)
    for kind, camera in (("smoke", "CAM-01 GUDANG"), ("fire", "CAM-02 PASAR")):
        keys = [k for k in scenes if k[0] == kind]
        chosen = sorted(random.sample(keys, min(args.scenes, len(keys))))
        images = [path for key in chosen for path in scenes[key]]
        out = args.out / f"cctv_{kind}.mp4"
        frames = write_video(images, out, camera, args.fps, args.seconds, size, args.seed)
        print(f"{out} {frames} frames {frames / args.fps:.0f}s")


if __name__ == "__main__":
    main()
