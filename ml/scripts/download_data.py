"""Download raw datasets into ml/data/raw/.

Usage (from Code/):
    python ml/scripts/download_data.py            # all sources
    python ml/scripts/download_data.py gd trashnet

Requirements: kaggle (token in ~/.kaggle/access_token), huggingface_hub, pyarrow, requests.
A source is skipped once its `.complete` marker exists; an interrupted source is
re-downloaded (HF resumes from the last finished shard), so the script is safe to re-run.
Licenses: see docs/dataset-research.md section 6.
"""

import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

import requests

RAW_DIR = Path(__file__).resolve().parents[1] / "data" / "raw"
CHUNK_SIZE = 1 << 20  # 1 MiB
MIN_FREE_GB = 3

URLS = {
    "realwaste": "https://archive.ics.uci.edu/static/public/908/realwaste.zip",
    "trashnet": "https://github.com/garythung/trashnet/raw/master/data/dataset-resized.zip",
    "nextech14": (
        "https://data.mendeley.com/public-files/datasets/p6hgv27jh4/files/"
        "681f3a83-6c40-4e24-9e37-d11e7a600da1/file_downloaded"
    ),
}
KAGGLE_GD = "sumn2u/garbage-classification-v2"
HF_REPO = "4w4kt/waste-dataset-image"
HF_KEEP_LABELS = {0: "e_waste", 4: "light_bulbs"}  # only B3 classes are used
HF_DONE_SHARDS = ".done_shards"  # resume log for the HF download
COMPLETE_MARKER = ".complete"  # written only after a source finishes successfully


def check_disk_space() -> None:
    free_gb = shutil.disk_usage(RAW_DIR).free / 1e9
    if free_gb < MIN_FREE_GB:
        sys.exit(f"Only {free_gb:.1f} GB free; need at least {MIN_FREE_GB} GB.")


def download_and_unzip(name: str, url: str) -> None:
    target = RAW_DIR / name
    with tempfile.TemporaryDirectory() as tmp:
        zip_path = Path(tmp) / f"{name}.zip"
        with requests.get(url, stream=True, timeout=60) as resp:
            resp.raise_for_status()
            with open(zip_path, "wb") as fh:
                for chunk in resp.iter_content(CHUNK_SIZE):
                    fh.write(chunk)
        with zipfile.ZipFile(zip_path) as zf:
            zf.extractall(target)


def download_gd() -> None:
    from kaggle.api.kaggle_api_extended import KaggleApi

    api = KaggleApi()
    api.authenticate()
    api.dataset_download_files(KAGGLE_GD, path=str(RAW_DIR / "gd_v2"), unzip=True, quiet=False)


def download_hf_b3() -> None:
    """Download parquet shards one at a time and keep only the B3 classes."""
    import pyarrow as pa
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    from huggingface_hub import HfApi, hf_hub_download

    target = RAW_DIR / "hf_4w4kt"
    for folder in HF_KEEP_LABELS.values():
        (target / folder).mkdir(parents=True, exist_ok=True)

    shards = sorted(
        f.path
        for f in HfApi().list_repo_tree(HF_REPO, repo_type="dataset", recursive=True)
        if f.path.endswith(".parquet")
    )
    done_log = target / HF_DONE_SHARDS
    done = set(done_log.read_text().split()) if done_log.exists() else set()
    saved = 0
    for i, shard in enumerate(shards, 1):
        if shard in done:
            continue
        with tempfile.TemporaryDirectory() as tmp:
            local = hf_hub_download(HF_REPO, shard, repo_type="dataset", local_dir=tmp)
            table = pq.read_table(local, columns=["image", "label"])
            # filter before converting to Python objects to keep memory low
            mask = pc.is_in(table["label"], pa.array(list(HF_KEEP_LABELS)))
            row_ids = pc.indices_nonzero(mask).to_pylist()  # original row index -> stable names
            table = table.filter(mask)
            images = table.column("image").to_pylist()
            labels = table.column("label").to_pylist()
            for row_idx, img, label in zip(row_ids, images, labels):
                suffix = Path(img.get("path") or "x.jpg").suffix or ".jpg"
                out = target / HF_KEEP_LABELS[label] / f"{Path(shard).stem}_{row_idx}{suffix}"
                out.write_bytes(img["bytes"])
                saved += 1
        with open(done_log, "a") as fh:  # filenames are deterministic, so a re-run is safe
            fh.write(shard + "\n")
        print(f"  [{i}/{len(shards)}] {shard} -> total B3 saved: {saved}", flush=True)


SOURCES = {
    "gd": ("gd_v2", download_gd),
    "realwaste": ("realwaste", lambda: download_and_unzip("realwaste", URLS["realwaste"])),
    "trashnet": ("trashnet", lambda: download_and_unzip("trashnet", URLS["trashnet"])),
    "nextech14": ("nextech14", lambda: download_and_unzip("nextech14", URLS["nextech14"])),
    "hf": ("hf_4w4kt", download_hf_b3),
}


def main(selected: list[str]) -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    unknown = set(selected) - SOURCES.keys()
    if unknown:
        sys.exit(f"Unknown source(s): {sorted(unknown)}. Choose from {sorted(SOURCES)}.")

    failed = []
    for key in selected or SOURCES:
        folder, fn = SOURCES[key]
        marker = RAW_DIR / folder / COMPLETE_MARKER
        if marker.exists():
            print(f"[skip] {key}: already complete")
            continue
        check_disk_space()
        print(f"[download] {key} ...", flush=True)
        try:
            fn()
        except Exception as exc:  # continue with other sources; HF keeps progress to resume
            if key != "hf":
                shutil.rmtree(RAW_DIR / folder, ignore_errors=True)
            print(f"[error] {key}: {exc!r}")
            failed.append(key)
            continue
        marker.touch()
        print(f"[done] {key}", flush=True)

    if failed:
        sys.exit(f"Failed sources: {failed}")


if __name__ == "__main__":
    main(sys.argv[1:])
