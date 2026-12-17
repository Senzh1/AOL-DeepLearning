import json
from pathlib import Path

import cv2
import numpy as np
import pytest
import yaml

from ml.config import COCO_FILE, HELM, NO_HELM, YoloSource
from ml.data import (
    add_low_resolution,
    add_yolo_source,
    build_yolo,
    category_map,
    coco_box_to_row,
    coco_to_rows,
    find_coco_root,
    find_source,
    ground_truth_boxes,
    label_path_for,
    list_images,
    read_labels,
    remap_rows,
    row_to_xyxy,
    summarize,
    write_config,
    write_labels,
)

CATEGORIES = [{"id": 0, "name": "Helmet"}, {"id": 1, "name": "helm"}, {"id": 2, "name": "no_helm"}]


def make_coco(images: list[tuple[str, int, int]], annotations: list[tuple[int, int, list[float]]]) -> dict:
    return {
        "categories": CATEGORIES,
        "images": [{"id": i, "file_name": name, "width": w, "height": h} for i, (name, w, h) in enumerate(images)],
        "annotations": [
            {"id": k, "image_id": image_id, "category_id": cat, "bbox": bbox}
            for k, (image_id, cat, bbox) in enumerate(annotations)
        ],
    }


def make_split(folder: Path, names: list[str], annotations) -> None:
    folder.mkdir(parents=True)
    for name in names:
        cv2.imwrite(str(folder / name), np.zeros((50, 100, 3), dtype=np.uint8))
    (folder / COCO_FILE).write_text(json.dumps(make_coco([(n, 100, 50) for n in names], annotations)))


@pytest.fixture
def coco_root(tmp_path: Path) -> Path:
    root = tmp_path / "input" / "helmet"
    make_split(root / "train", ["image-1-_jpg.rf.a.jpg", "image-2-_jpg.rf.b.jpg"], [(0, 1, [10, 10, 20, 10]), (1, 2, [50, 20, 10, 10])])
    make_split(root / "valid", ["image-3-_jpg.rf.c.jpg"], [(0, 2, [0, 0, 10, 10])])
    make_split(root / "test", ["image-4-_jpg.rf.d.jpg"], [])
    return root


def test_category_map_ignores_supercategory():
    assert category_map(CATEGORIES) == {1: HELM, 2: NO_HELM}
    assert category_map([{"id": 7, "name": "No-Helm"}, {"id": 8, "name": "Helm "}]) == {7: NO_HELM, 8: HELM}
    assert category_map([{"id": 0, "name": "Helmet"}]) == {}


def test_coco_box_to_row_normalizes_and_clips():
    assert coco_box_to_row(HELM, [10, 10, 20, 10], 100, 50) == pytest.approx((HELM, 0.2, 0.3, 0.2, 0.2))
    cls, x, y, w, h = coco_box_to_row(NO_HELM, [-10, 40, 30, 30], 100, 50)
    assert cls == NO_HELM
    assert (x, w) == pytest.approx((0.1, 0.2))
    assert (y, h) == pytest.approx((0.9, 0.2))
    assert coco_box_to_row(HELM, [99.5, 10, 5, 5], 100, 50) is None
    assert coco_box_to_row(HELM, [10, 10, 0.5, 10], 100, 50) is None


def test_coco_to_rows_keeps_empty_images_and_skips_unknown():
    coco = make_coco([("a.jpg", 100, 50), ("b.jpg", 100, 50)], [(0, 1, [10, 10, 20, 10]), (0, 0, [1, 1, 5, 5]), (5, 1, [1, 1, 5, 5])])
    rows = coco_to_rows(coco)
    assert set(rows) == {"a.jpg", "b.jpg"}
    assert len(rows["a.jpg"]) == 1 and rows["a.jpg"][0][0] == HELM
    assert rows["b.jpg"] == []


def test_find_coco_root(coco_root: Path, tmp_path: Path):
    assert find_coco_root(tmp_path / "input") == coco_root
    with pytest.raises(FileNotFoundError):
        find_coco_root(tmp_path / "nothing")


def test_find_coco_root_requires_all_splits(tmp_path: Path):
    make_split(tmp_path / "x" / "train", ["a.jpg"], [])
    with pytest.raises(FileNotFoundError):
        find_coco_root(tmp_path)


def test_build_yolo(coco_root: Path, tmp_path: Path):
    out = tmp_path / "yolo"
    config = build_yolo(coco_root, out)
    loaded = yaml.safe_load(config.read_text())
    assert loaded["names"] == {0: "helm", 1: "no_helm"}
    assert loaded["val"] == "val/images"
    assert Path(loaded["path"]) == out.resolve()
    assert summarize(out / "train" / "images")["boxes"] == {"helm": 1, "no_helm": 1}
    assert summarize(out / "val" / "images")["boxes"] == {"helm": 0, "no_helm": 1}
    test = summarize(out / "test" / "images")
    assert test["images"] == 1 and test["negatives"] == 1
    assert build_yolo(coco_root, out) == config


def test_label_round_trip(tmp_path: Path):
    path = tmp_path / "labels" / "a.txt"
    write_labels(path, [(1, 0.5, 0.5, 0.25, 0.125)])
    path.write_text(path.read_text() + "bad line\nx 1 2 3 4\n")
    assert read_labels(path) == [(1, 0.5, 0.5, 0.25, 0.125)]
    assert read_labels(tmp_path / "missing.txt") == []


def test_label_path_for_uses_last_images_folder():
    path = Path("data") / "images" / "train" / "images" / "a.jpg"
    assert label_path_for(path) == Path("data") / "images" / "train" / "labels" / "a.txt"


def test_row_to_xyxy_and_ground_truth(tmp_path: Path):
    assert row_to_xyxy((1, 0.5, 0.5, 0.2, 0.4), 100, 50) == (1, pytest.approx((40.0, 15.0, 60.0, 35.0)))
    image = tmp_path / "images" / "a.jpg"
    image.parent.mkdir()
    image.write_bytes(b"x")
    write_labels(label_path_for(image), [(0, 0.5, 0.5, 0.2, 0.4)])
    cls, box = ground_truth_boxes(image, 100, 50)[0]
    assert cls == 0 and box == pytest.approx((40.0, 15.0, 60.0, 35.0))


def test_list_images_filters_extensions(tmp_path: Path):
    for name in ("a.jpg", "b.PNG", "c.txt", "d.json"):
        (tmp_path / name).write_bytes(b"x")
    assert [p.name for p in list_images(tmp_path)] == ["a.jpg", "b.PNG"]


SOURCE = YoloSource("orang/data-helm", {2: 0, 1: 1}, frozenset({3}), "valid")


def make_pair(folder, name, rows, size=(200, 100)):
    (folder / "images").mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(folder / "images" / f"{name}.jpg"), np.full((size[1], size[0], 3), 120, np.uint8))
    write_labels(folder / "labels" / f"{name}.txt", rows)


def test_remap_rows_drops_unknown_and_ambiguous_classes():
    assert remap_rows([(2, 0.5, 0.5, 0.1, 0.1), (1, 0.2, 0.2, 0.1, 0.1), (4, 0.5, 0.5, 0.9, 0.9)], SOURCE) == [
        (0, 0.5, 0.5, 0.1, 0.1),
        (1, 0.2, 0.2, 0.1, 0.1),
    ]
    assert remap_rows([(2, 0.5, 0.5, 0.1, 0.1), (3, 0.2, 0.2, 0.1, 0.1)], SOURCE) is None


def test_add_yolo_source_keeps_holdout_out_of_training(tmp_path):
    folder = tmp_path / "input" / "data-helm"
    make_pair(folder / "train", "a", [(2, 0.5, 0.5, 0.1, 0.1)])
    make_pair(folder / "train", "b", [(3, 0.5, 0.5, 0.1, 0.1)])
    make_pair(folder / "valid", "c", [(1, 0.5, 0.5, 0.1, 0.1)])
    out = tmp_path / "out"
    counts = add_yolo_source(SOURCE, find_source(tmp_path / "input", SOURCE), out)
    assert counts == {"train": 1, "skipped": 1, "test_extra": 1}
    assert [p.name for p in list_images(out / "train" / "images")] == ["data-helm_a.jpg"]
    assert read_labels(out / "test_extra" / "labels" / "data-helm_c.txt")[0][0] == 1


def test_find_source_reports_missing_dataset(tmp_path):
    with pytest.raises(FileNotFoundError):
        find_source(tmp_path, SOURCE)


def test_low_resolution_copy_shrinks_image_and_keeps_labels(tmp_path):
    make_pair(tmp_path / "train", "a", [(1, 0.5, 0.5, 0.1, 0.1)], size=(1280, 576))
    assert add_low_resolution(tmp_path, "train", "train_low") == 1
    image = cv2.imread(str(tmp_path / "train_low" / "images" / "rendah_a.jpg"))
    assert image.shape[:2] == (288, 640)
    assert read_labels(tmp_path / "train_low" / "labels" / "rendah_a.txt") == read_labels(tmp_path / "train" / "labels" / "a.txt")


def test_write_config_lists_every_split(tmp_path):
    config = yaml.safe_load(write_config(tmp_path, "x.yaml", ["train", "train_low"], ["val"]).read_text())
    assert config["train"] == ["train/images", "train_low/images"] and config["val"] == ["val/images"]
