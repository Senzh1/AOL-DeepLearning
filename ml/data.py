import shutil
from collections import Counter
from pathlib import Path

import yaml

from ml.config import CCTV_CLASS_MAP, CLASSES, IMAGE_EXTENSIONS, SPLITS


def list_images(folder: Path) -> list[Path]:
    return sorted(p for p in folder.rglob("*") if p.suffix.lower() in IMAGE_EXTENSIONS)


def label_path_for(image: Path) -> Path:
    parts = list(image.parts)
    for i in range(len(parts) - 1, -1, -1):
        if parts[i] == "images":
            parts[i] = "labels"
            break
    return Path(*parts).with_suffix(".txt")


def read_labels(path: Path) -> list[tuple[int, float, float, float, float]]:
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


def find_dfire(root: Path) -> Path:
    for candidate in sorted(root.rglob("train/images")):
        base = candidate.parent.parent
        if all((base / split / "images").is_dir() for split in SPLITS):
            return base
    raise FileNotFoundError(f"D-Fire train/val/test folders not found under {root}")


def find_cctv(root: Path) -> Path:
    for config in sorted(root.rglob("data.yaml")):
        loaded = yaml.safe_load(config.read_text())
        names = loaded.get("names") if isinstance(loaded, dict) else None
        if isinstance(names, dict):
            names = [names[k] for k in sorted(names)]
        if names and list(names)[:2] == ["fire", "smoke"] and (config.parent / "images").is_dir():
            return config.parent
    raise FileNotFoundError(f"CCTV dataset not found under {root}")


def write_dfire_yaml(base: Path, out: Path) -> Path:
    config = {
        "path": str(base.resolve()),
        "train": "train/images",
        "val": "val/images",
        "test": "test/images",
        "names": dict(enumerate(CLASSES)),
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(yaml.safe_dump(config, sort_keys=False))
    return out


def remap_rows(rows, mapping: dict[int, int]):
    return [(mapping[c], x, y, w, h) for c, x, y, w, h in rows if c in mapping]


def build_cctv(src: Path, out: Path) -> Path:
    labels_by_stem = {p.stem: p for p in src.rglob("*.txt")}
    images_out = out / "images"
    if out.exists():
        shutil.rmtree(out)
    images_out.mkdir(parents=True)
    for image in list_images(src / "images"):
        shutil.copy2(image, images_out / image.name)
        rows = read_labels(labels_by_stem[image.stem]) if image.stem in labels_by_stem else []
        write_labels(out / "labels" / f"{image.stem}.txt", remap_rows(rows, CCTV_CLASS_MAP))
    config = {"path": str(out.resolve()), "train": "images", "val": "images", "names": dict(enumerate(CLASSES))}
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


def ground_truth(images: list[Path]) -> dict[str, list[bool]]:
    table = {name: [] for name in CLASSES}
    table["any"] = []
    for image in images:
        classes = {row[0] for row in read_labels(label_path_for(image))}
        for i, name in enumerate(CLASSES):
            table[name].append(i in classes)
        table["any"].append(bool(classes))
    return table
