from pathlib import Path

import numpy as np
import pytest
import yaml
from PIL import Image

from ml import data
from ml.config import FIRE, SMOKE


def make_image(path: Path, size=(8, 8)) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.zeros((size[1], size[0], 3), dtype=np.uint8)).save(path)
    return path


def test_label_path_for_swaps_last_images_folder():
    image = Path("root") / "images" / "train" / "images" / "a.jpg"
    assert data.label_path_for(image) == Path("root") / "images" / "train" / "labels" / "a.txt"


def test_label_path_for_without_images_folder():
    assert data.label_path_for(Path("x") / "b.png") == Path("x") / "b.txt"


def test_labels_roundtrip(tmp_path):
    rows = [(0, 0.5, 0.5, 0.2, 0.3), (1, 0.1, 0.9, 0.05, 0.05)]
    path = tmp_path / "nested" / "a.txt"
    data.write_labels(path, rows)
    loaded = data.read_labels(path)
    assert len(loaded) == len(rows)
    for got, want in zip(loaded, rows):
        assert got[0] == want[0] and isinstance(got[0], int)
        assert got[1:] == pytest.approx(want[1:])


def test_read_labels_skips_malformed_lines(tmp_path):
    path = tmp_path / "a.txt"
    path.write_text("0 0.5 0.5 0.1 0.1\n\n1 0.2\nfoo bar baz qux quux\n1.0 0.3 0.3 0.2 0.2 0.99\n")
    rows = data.read_labels(path)
    assert [r[0] for r in rows] == [0, 1]
    assert rows[1] == pytest.approx((1, 0.3, 0.3, 0.2, 0.2))


def test_read_labels_missing_file(tmp_path):
    assert data.read_labels(tmp_path / "none.txt") == []


def test_write_labels_empty_creates_file(tmp_path):
    path = tmp_path / "labels" / "empty.txt"
    data.write_labels(path, [])
    assert path.exists() and path.read_text() == ""


def test_find_dfire(tmp_path):
    base = tmp_path / "download" / "dfire"
    for split in ("train", "val", "test"):
        (base / split / "images").mkdir(parents=True)
        (base / split / "labels").mkdir(parents=True)
    (tmp_path / "other" / "train" / "images").mkdir(parents=True)
    assert data.find_dfire(tmp_path) == base


def test_find_dfire_missing(tmp_path):
    (tmp_path / "train" / "images").mkdir(parents=True)
    with pytest.raises(FileNotFoundError):
        data.find_dfire(tmp_path)


@pytest.mark.parametrize("names", [{0: "fire", 1: "smoke"}, {1: "smoke", 0: "fire"}, ["fire", "smoke"]])
def test_find_cctv(tmp_path, names):
    decoy = tmp_path / "a_decoy"
    (decoy / "images").mkdir(parents=True)
    (decoy / "data.yaml").write_text(yaml.safe_dump({"names": ["smoke", "fire"]}))
    empty = tmp_path / "b_empty"
    empty.mkdir()
    (empty / "data.yaml").write_text("")
    target = tmp_path / "c_cctv"
    (target / "images").mkdir(parents=True)
    (target / "data.yaml").write_text(yaml.safe_dump({"names": names}))
    assert data.find_cctv(tmp_path) == target


def test_find_cctv_requires_images_folder(tmp_path):
    (tmp_path / "data.yaml").write_text(yaml.safe_dump({"names": ["fire", "smoke"]}))
    with pytest.raises(FileNotFoundError):
        data.find_cctv(tmp_path)


def test_write_dfire_yaml(tmp_path):
    base = tmp_path / "dfire"
    base.mkdir()
    out = data.write_dfire_yaml(base, tmp_path / "cfg" / "dfire.yaml")
    config = yaml.safe_load(out.read_text())
    assert config == {
        "path": str(base.resolve()),
        "train": "train/images",
        "val": "val/images",
        "test": "test/images",
        "names": {0: "smoke", 1: "fire"},
    }


def test_remap_rows_drops_unknown_classes():
    rows = [(0, 0.1, 0.1, 0.1, 0.1), (1, 0.2, 0.2, 0.2, 0.2), (5, 0.3, 0.3, 0.3, 0.3)]
    assert data.remap_rows(rows, {0: 1, 1: 0}) == [(1, 0.1, 0.1, 0.1, 0.1), (0, 0.2, 0.2, 0.2, 0.2)]


def test_build_cctv(tmp_path):
    src = tmp_path / "cctv"
    make_image(src / "images" / "a.jpg")
    make_image(src / "images" / "b.png")
    make_image(src / "images" / "c.jpg")
    data.write_labels(src / "labels" / "a.txt", [(0, 0.5, 0.5, 0.2, 0.2)])
    data.write_labels(src / "annotations" / "deep" / "b.txt", [(1, 0.4, 0.4, 0.1, 0.1), (0, 0.6, 0.6, 0.1, 0.1)])
    out = tmp_path / "built"
    (out / "stale").mkdir(parents=True)

    target = data.build_cctv(src, out)

    assert not (out / "stale").exists()
    assert sorted(p.name for p in (out / "images").iterdir()) == ["a.jpg", "b.png", "c.jpg"]
    assert [r[0] for r in data.read_labels(out / "labels" / "a.txt")] == [FIRE]
    assert [r[0] for r in data.read_labels(out / "labels" / "b.txt")] == [SMOKE, FIRE]
    assert (out / "labels" / "c.txt").exists()
    assert data.read_labels(out / "labels" / "c.txt") == []
    config = yaml.safe_load(target.read_text())
    assert config["path"] == str(out.resolve())
    assert config["train"] == config["val"] == "images"
    assert config["names"] == {0: "smoke", 1: "fire"}


def make_labeled_set(tmp_path):
    images = tmp_path / "set" / "images"
    labels = tmp_path / "set" / "labels"
    paths = [make_image(images / f"{name}.jpg") for name in ("a", "b", "c", "d")]
    data.write_labels(labels / "a.txt", [(0, 0.5, 0.5, 0.1, 0.1), (0, 0.2, 0.2, 0.1, 0.1)])
    data.write_labels(labels / "b.txt", [(1, 0.5, 0.5, 0.1, 0.1), (0, 0.3, 0.3, 0.1, 0.1)])
    data.write_labels(labels / "c.txt", [])
    return images, paths


def test_summarize(tmp_path):
    images, _ = make_labeled_set(tmp_path)
    assert data.summarize(images) == {
        "images": 4,
        "negatives": 2,
        "boxes": {"smoke": 3, "fire": 1},
        "images_with": {"smoke": 2, "fire": 1},
    }


def test_ground_truth(tmp_path):
    _, paths = make_labeled_set(tmp_path)
    assert data.ground_truth(paths) == {
        "smoke": [True, True, False, False],
        "fire": [False, True, False, False],
        "any": [True, True, False, False],
    }


def test_list_images_filters_extensions(tmp_path):
    make_image(tmp_path / "x" / "a.JPG")
    make_image(tmp_path / "b.png")
    (tmp_path / "notes.txt").write_text("hi")
    assert [p.name for p in data.list_images(tmp_path)] == ["b.png", "a.JPG"]
