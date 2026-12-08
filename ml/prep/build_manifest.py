"""Build ml/data/manifest.csv: map every raw image to our classes, hash, dedup.

Usage (from Code/):
    python -m ml.prep.build_manifest [--threshold 4] [--workers 4]

Output columns: path (relative to ml/data/raw), source, original_class, class,
category, license, phash (hex), width, height, status, dup_of, error.
status is one of: keep | duplicate | conflict | corrupt.
"""

import argparse
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path, PurePosixPath

import numpy as np
import pandas as pd

from ml.prep.dedup import compute_phash, group_duplicates
from ml.prep.mapping import CATEGORY, CLASSES, SOURCE_PRIORITY, SOURCES, map_label

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
RAW_DIR = DATA_DIR / "raw"
MANIFEST_PATH = DATA_DIR / "manifest.csv"
DEFAULT_THRESHOLD = 4  # max differing phash bits to call two images duplicates
DEFAULT_WORKERS = 4
PROGRESS_EVERY = 2000


def collect_records(raw_dir: Path) -> tuple[list[dict], dict[str, int]]:
    """Walk sources in priority order; return in-scope records and out-of-scope counts."""
    records, out_of_scope = [], {}
    for source in SOURCE_PRIORITY:
        spec = SOURCES[source]
        root = raw_dir / spec.folder
        if not root.exists():
            print(f"[warn] {source}: {root} missing, skipped")
            continue
        if not (root / ".complete").exists():
            print(f"[warn] {source}: download incomplete (no .complete marker)")
        for path in sorted(p for p in root.rglob("*") if p.is_file()):
            rel = PurePosixPath(path.relative_to(root).as_posix())
            mapped = map_label(source, rel)
            if mapped is None:
                continue
            original, our_class = mapped
            if our_class is None:
                key = f"{source}/{original}"
                out_of_scope[key] = out_of_scope.get(key, 0) + 1
                continue
            records.append(
                {
                    "path": path.relative_to(raw_dir).as_posix(),
                    "source": source,
                    "original_class": original,
                    "class": our_class,
                    "category": CATEGORY[our_class],
                    "license": spec.license,
                }
            )
    return records, out_of_scope


def hash_all(paths: list[Path], workers: int) -> list:
    results = []
    with ProcessPoolExecutor(max_workers=workers) as pool:
        for i, res in enumerate(pool.map(compute_phash, paths, chunksize=64), 1):
            results.append(res)
            if i % PROGRESS_EVERY == 0:
                print(f"  hashed {i}/{len(paths)}", flush=True)
    return results


def build(threshold: int, workers: int) -> pd.DataFrame:
    records, out_of_scope = collect_records(RAW_DIR)
    print(f"{len(records)} in-scope images; out of scope: {sum(out_of_scope.values())}")
    hashes = hash_all([RAW_DIR / r["path"] for r in records], workers)

    df = pd.DataFrame(records)
    df["phash"] = [f"{h.phash:016x}" if h.phash is not None else "" for h in hashes]
    df["width"] = [h.width for h in hashes]
    df["height"] = [h.height for h in hashes]
    df["error"] = [h.error or "" for h in hashes]
    df["status"] = np.where(df["error"] != "", "corrupt", "")
    df["dup_of"] = ""

    valid = df.index[df["status"] == ""]
    values = np.array([int(df.at[i, "phash"], 16) for i in valid], dtype=np.uint64)
    result = group_duplicates(values, df.loc[valid, "class"].tolist(), threshold)
    status = np.where(result.conflict, "conflict", np.where(result.dup_of == -1, "keep", "duplicate"))
    df.loc[valid, "status"] = status
    rep_paths = df.loc[valid, "path"].to_numpy()
    df.loc[valid, "dup_of"] = [rep_paths[d] if d >= 0 else "" for d in result.dup_of]
    return df


def print_summary(df: pd.DataFrame) -> None:
    print("\nStatus counts:\n" + df["status"].value_counts().to_string())
    kept = df[df["status"] == "keep"]
    table = pd.crosstab(kept["class"], kept["source"], margins=True, margins_name="TOTAL")
    print("\nKept images per class x source:\n" + table.reindex([*CLASSES, "TOTAL"]).to_string())
    b3 = kept[kept["class"] == "b3"].groupby(["source", "original_class"]).size()
    print("\nB3 breakdown:\n" + b3.to_string())
    dup_pairs = df[df["status"] == "duplicate"].groupby("source").size()
    print("\nDuplicates removed per source:\n" + dup_pairs.to_string())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--threshold", type=int, default=DEFAULT_THRESHOLD)
    parser.add_argument("--workers", type=int, default=DEFAULT_WORKERS)
    args = parser.parse_args()

    df = build(args.threshold, args.workers)
    df.to_csv(MANIFEST_PATH, index=False)
    print(f"\nWrote {len(df)} rows to {MANIFEST_PATH}")
    print_summary(df)


if __name__ == "__main__":
    main()
