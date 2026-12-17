import json
import os
import shutil
import zlib
from collections import Counter
from pathlib import Path

import cv2
import yaml

from ml.config import CLASSES, COCO_FILE, COCO_NAME_MAP, IMAGE_EXTENSIONS, LOW_RES_WIDTH, SPLIT_DIRS, YoloSource

Row = tuple[int, float, float, float, float]
Box = tuple[float, float, float, float]


def list_images(folder: Path) -> list[Path]:
    return sorted(p for p in folder.rglob("*") if p.suffix.lower() in IMAGE_EXTENSIONS)


def label_path_for(image: Path) -> Path:
    parts = list(image.parts)
    for i in range(len(parts) - 1, -1, -1):
        if parts[i] == "images":
            parts[i] = "labels"
            break
    return Path(*parts).with_suffix(".txt")


def read_labels(path: Path) -> list[Row]:
    if not path.exists():
        return []
    rows = []
    for line in path.read_text().splitlines():
        values = line.split()
        if len(values) < 5:
            continue
        try:
            cls, x, y, w, h = int(float(values[0])), *map(float, values[1:5])
        except ValueError:
            continue
        rows.append((cls, x, y, w, h))
    return rows


def write_labels(path: Path, rows) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(f"{c} {x:.6f} {y:.6f} {w:.6f} {h:.6f}\n" for c, x, y, w, h in rows))


def find_coco_root(root: Path) -> Path:
    for candidate in sorted(root.rglob(f"train/{COCO_FILE}")):
        base = candidate.parent.parent
        if all((base / folder / COCO_FILE).is_file() for folder in SPLIT_DIRS.values()):
            return base
    raise FileNotFoundError(f"helmet dataset with train, valid and test COCO files not found under {root}")


def normalize_name(name: str) -> str:
    return str(name).strip().lower().replace("-", "_").replace(" ", "_")


def category_map(categories: list[dict]) -> dict[int, int]:
    mapping = {}
    for category in categories:
        name = normalize_name(category.get("name", ""))
        if name in COCO_NAME_MAP:
            mapping[int(category["id"])] = COCO_NAME_MAP[name]
    return mapping


def coco_box_to_row(cls: int, box, width: float, height: float) -> Row | None:
    x, y, w, h = (float(v) for v in box)
    x1, y1 = max(0.0, x), max(0.0, y)
    x2, y2 = min(width, x + w), min(height, y + h)
    if x2 - x1 < 1 or y2 - y1 < 1:
        return None
    return (cls, (x1 + x2) / 2 / width, (y1 + y2) / 2 / height, (x2 - x1) / width, (y2 - y1) / height)


def coco_to_rows(coco: dict) -> dict[str, list[Row]]:
    mapping = category_map(coco.get("categories", []))
    images = {int(img["id"]): img for img in coco.get("images", [])}
    rows: dict[str, list[Row]] = {img["file_name"]: [] for img in images.values()}
    for ann in coco.get("annotations", []):
        image = images.get(int(ann["image_id"]))
        cls = mapping.get(int(ann["category_id"]))
        if image is None or cls is None:
            continue
        row = coco_box_to_row(cls, ann["bbox"], float(image["width"]), float(image["height"]))
        if row is not None:
            rows[image["file_name"]].append(row)
    return rows


def place(src: Path, dst: Path) -> None:
    if dst.exists():
        return
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def remap_rows(rows: list[Row], source: YoloSource) -> list[Row] | None:
    if any(row[0] in source.skip_classes for row in rows):
        return None
    return [(source.class_map[row[0]], *row[1:]) for row in rows if row[0] in source.class_map]


def find_source(root: Path, source: YoloSource) -> Path:
    for candidate in sorted(root.rglob(source.name)):
        if candidate.is_dir():
            return candidate
    raise FileNotFoundError(f"{source.slug} not found under {root}")


def add_yolo_source(source: YoloSource, folder: Path, out: Path) -> dict[str, int]:
    counts = Counter()
    for image in list_images(folder):
        labels = label_path_for(image)
        rows = remap_rows(read_labels(labels), source) if labels.is_file() else None
        if not rows:
            counts["skipped"] += 1
            continue
        split = "test_extra" if source.holdout in image.relative_to(folder).parts else "train"
        name = f"{source.name[:12]}_{image.stem}"
        target = out / split / "images" / f"{name}{image.suffix.lower()}"
        target.parent.mkdir(parents=True, exist_ok=True)
        place(image, target)
        write_labels(out / split / "labels" / f"{name}.txt", rows)
        counts[split] += 1
    return dict(counts)


def degrade(image, width: int, seed: int):
    height = max(1, round(image.shape[0] * width / image.shape[1]))
    small = cv2.resize(image, (width, height), interpolation=cv2.INTER_AREA)
    if seed % 3 == 0:
        small = cv2.GaussianBlur(small, (3, 3), 0)
    quality = 40 + seed % 41
    ok, buffer = cv2.imencode(".jpg", small, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        raise RuntimeError("cannot encode low resolution image")
    return cv2.imdecode(buffer, cv2.IMREAD_COLOR)


def add_low_resolution(out: Path, split: str, target: str, width: int = LOW_RES_WIDTH) -> int:
    images = list_images(out / split / "images")
    folder = out / target / "images"
    folder.mkdir(parents=True, exist_ok=True)
    for path in images:
        name = f"rendah_{path.stem}"
        image = cv2.imread(str(path))
        cv2.imwrite(str(folder / f"{name}.jpg"), degrade(image, width, zlib.crc32(path.name.encode())))
        write_labels(out / target / "labels" / f"{name}.txt", read_labels(label_path_for(path)))
    return len(images)


def write_config(out: Path, name: str, train: list[str], val: list[str]) -> Path:
    config = {
        "path": str(out.resolve()),
        "train": [f"{split}/images" for split in train],
        "val": [f"{split}/images" for split in val],
        "names": dict(enumerate(CLASSES)),
    }
    target = out / name
    target.write_text(yaml.safe_dump(config, sort_keys=False))
    return target


def build_yolo(src_root: Path, out: Path) -> Path:
    out.mkdir(parents=True, exist_ok=True)
    for split, folder in SPLIT_DIRS.items():
        coco = json.loads((src_root / folder / COCO_FILE).read_text())
        images_out = out / split / "images"
        images_out.mkdir(parents=True, exist_ok=True)
        for name, rows in coco_to_rows(coco).items():
            source = src_root / folder / name
            if not source.is_file():
                continue
            place(source, images_out / name)
            write_labels(out / split / "labels" / f"{Path(name).stem}.txt", rows)
    config = {
        "path": str(out.resolve()),
        "train": "train/images",
        "val": "val/images",
        "test": "test/images",
        "names": dict(enumerate(CLASSES)),
    }
    target = out / "data.yaml"
    target.write_text(yaml.safe_dump(config, sort_keys=False))
    return target


def summarize(images_dir: Path) -> dict:
    images = list_images(images_dir)
    boxes, with_class = Counter(), Counter()
    negatives = 0
    for image in images:
        classes = [row[0] for row in read_labels(label_path_for(image))]
        if not classes:
            negatives += 1
        boxes.update(classes)
        with_class.update(set(classes))
    return {
        "images": len(images),
        "negatives": negatives,
        "boxes": {name: boxes[i] for i, name in enumerate(CLASSES)},
        "images_with": {name: with_class[i] for i, name in enumerate(CLASSES)},
    }


def row_to_xyxy(row: Row, width: float, height: float) -> tuple[int, Box]:
    cls, x, y, w, h = row
    return cls, ((x - w / 2) * width, (y - h / 2) * height, (x + w / 2) * width, (y + h / 2) * height)


def ground_truth_boxes(image: Path, width: float, height: float) -> list[tuple[int, Box]]:
    return [row_to_xyxy(row, width, height) for row in read_labels(label_path_for(image))]
