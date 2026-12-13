from datetime import datetime
from pathlib import Path

import cv2
import numpy as np

from ml.make_dummy_cctv import SIZE, frame_index, main, ordered_frames, overlay, split_scenes, write_video


def make_frames(folder: Path, specs: list[tuple[int, int]]) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for idx, shade in specs:
        cv2.imwrite(str(folder / f"image-{idx}-_jpg.rf.x{idx}.jpg"), np.full((60, 120, 3), shade, dtype=np.uint8))


def test_frame_index():
    assert frame_index(Path("image-42-_jpg.rf.abc.jpg")) == 42
    assert frame_index(Path("other.jpg")) is None


def test_ordered_frames_sorts_numerically_across_folders(tmp_path: Path):
    make_frames(tmp_path / "train", [(10, 0), (2, 0)])
    make_frames(tmp_path / "valid", [(3, 0)])
    (tmp_path / "train" / "readme.jpg").write_bytes(b"x")
    assert [frame_index(p) for p in ordered_frames(tmp_path)] == [2, 3, 10]


def test_split_scenes_on_big_change(tmp_path: Path):
    make_frames(tmp_path, [(1, 20), (2, 22), (3, 200), (4, 205)])
    scenes = split_scenes(ordered_frames(tmp_path))
    assert [len(s) for s in scenes] == [2, 2]


def test_overlay_and_write_video(tmp_path: Path):
    frame = overlay(np.zeros((SIZE[1], SIZE[0], 3), dtype=np.uint8), "CAM-01", datetime(2026, 1, 1), True)
    assert frame[-17, SIZE[0] - 70].tolist() == [0, 0, 255]
    make_frames(tmp_path / "src", [(1, 50), (2, 60)])
    count = write_video(ordered_frames(tmp_path / "src"), tmp_path / "v.mp4", "CAM", 4, 3, datetime(2026, 1, 1))
    assert count == 6
    cap = cv2.VideoCapture(str(tmp_path / "v.mp4"))
    assert int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) == 6
    cap.release()


def test_main_writes_longest_scenes(tmp_path: Path):
    make_frames(tmp_path / "src", [(i, 20) for i in range(1, 6)] + [(i, 220) for i in range(6, 9)])
    written = main(["--src", str(tmp_path / "src"), "--out", str(tmp_path / "out"), "--cameras", "1", "--min-frames", "2", "--hold", "1"])
    assert [p.name for p in written] == ["cctv_jalan_1.mp4"]
    cap = cv2.VideoCapture(str(written[0]))
    assert int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) == 5
    cap.release()
