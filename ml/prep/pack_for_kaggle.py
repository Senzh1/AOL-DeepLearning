"""Resize the selected images and upload them as a PRIVATE Kaggle dataset.

Usage (from Code/), after make_splits:
    python -m ml.prep.pack_for_kaggle            # resize + write metadata
    python -m ml.prep.pack_for_kaggle --upload   # ... and create the Kaggle dataset

Output: ml/data/kaggle/{images/<split>/<class>/<n>.jpg, splits.csv, dataset-metadata.json}
The dataset must stay private: some sources are CC BY-NC or have an unknown license.
"""

import argparse
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pandas as pd
from PIL import Image

from ml.prep.build_manifest import DATA_DIR, RAW_DIR
from ml.prep.make_splits import SPLITS_PATH

OUT_DIR = DATA_DIR / "kaggle"
SHORT_SIDE = 256  # training uses 224 crops
JPEG_QUALITY = 90
DATASET_SLUG = "smart-waste-sorting-v1"
KEEP_COLUMNS = ["path", "class", "subtype", "source", "original_class", "license", "split"]


def packed_relpath(split: str, cls: str, index: int) -> str:
    return f"images/{split}/{cls}/{index:05d}.jpg"


def resize_one(job: tuple[str, str]) -> str | None:
    """Resize so the short side is SHORT_SIDE; returns an error message or None."""
    src, dst = job
    try:
        with Image.open(src) as img:
            img = img.convert("RGB")
            scale = SHORT_SIDE / min(img.size)
            if scale < 1:
                img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
            Path(dst).parent.mkdir(parents=True, exist_ok=True)
            img.save(dst, "JPEG", quality=JPEG_QUALITY)
        return None
    except Exception as exc:
        return f"{src}: {type(exc).__name__}: {exc}"


def pack(workers: int) -> pd.DataFrame:
    splits = pd.read_csv(SPLITS_PATH, keep_default_na=False)
    packed = splits.assign(
        raw_path=splits["path"],
        path=[packed_relpath(s, c, i) for i, (s, c) in enumerate(zip(splits["split"], splits["class"]))],
    )
    jobs = [(str(RAW_DIR / r), str(OUT_DIR / p)) for r, p in zip(packed["raw_path"], packed["path"])]
    with ProcessPoolExecutor(max_workers=workers) as pool:
        errors = [e for e in pool.map(resize_one, jobs, chunksize=64) if e]
    if errors:
        raise SystemExit("Resize failed:\n" + "\n".join(errors[:20]))
    packed[KEEP_COLUMNS].to_csv(OUT_DIR / "splits.csv", index=False)
    return packed


def write_metadata(username: str) -> None:
    meta = {"title": "Smart Waste Sorting v1", "id": f"{username}/{DATASET_SLUG}", "licenses": [{"name": "other"}]}
    (OUT_DIR / "dataset-metadata.json").write_text(json.dumps(meta, indent=2))


def upload() -> None:
    """`datasets create` is private unless --public is passed."""
    cmd = [sys.executable, "-m", "kaggle", "datasets", "create", "-p", str(OUT_DIR), "-r", "zip"]
    subprocess.run(cmd, check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--upload", action="store_true")
    parser.add_argument("--username", help="Kaggle username (required with --upload)")
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()
    if args.upload and not args.username:
        parser.error("--upload needs --username")

    packed = pack(args.workers)
    print(f"Packed {len(packed)} images into {OUT_DIR}")
    if args.upload:
        write_metadata(args.username)
        upload()


if __name__ == "__main__":
    main()
