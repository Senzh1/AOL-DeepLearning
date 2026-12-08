"""Cap images per class, balance B3 sub-types, and split train/val/test.

Usage (from Code/), after build_manifest:
    python -m ml.prep.make_splits [--cap 2000] [--seed 42]

Reads ml/data/manifest.csv (only status == keep) and writes ml/data/splits.csv
with the manifest columns plus `subtype` and `split` (train | val | test).
Splitting is stratified per class (and per B3 sub-type) with exact counts.
"""

import argparse

import numpy as np
import pandas as pd

from ml.prep.build_manifest import DATA_DIR, MANIFEST_PATH
from ml.prep.mapping import CLASSES

SPLITS_PATH = DATA_DIR / "splits.csv"
DEFAULT_CAP = 2000
DEFAULT_SEED = 42
DEFAULT_RATIOS = (0.70, 0.15, 0.15)
SPLIT_NAMES = ("train", "val", "test")
# B3 is dominated by lamps / e-waste from one source; the quota keeps batteries represented.
DEFAULT_B3_QUOTA = {"battery": 700, "light_bulbs": 650, "e_waste": 650}


def b3_subtype(original_class: str) -> str:
    return original_class.lower().replace("-", "_")


def select_capped(df: pd.DataFrame, cap: int, b3_quota: dict[str, int], seed: int) -> pd.DataFrame:
    """Deterministic random subset.

    B3 with a quota: at most quota[subtype] per sub-type. Every other class
    (and B3 without a quota): at most `cap` images. Input is not modified.
    """
    out = df.assign(subtype=np.where(df["class"] == "b3", df["original_class"].map(b3_subtype), ""))
    use_quota = (out["class"] == "b3") & bool(b3_quota)
    keys = np.where(use_quota, "b3/" + out["subtype"], out["class"])
    parts = []
    for key in sorted(set(keys)):
        group = out[keys == key]
        limit = b3_quota.get(key.removeprefix("b3/"), 0) if key.startswith("b3/") else cap
        parts.append(group.sample(n=min(limit, len(group)), random_state=seed))
    return pd.concat(parts, ignore_index=True) if parts else out.iloc[0:0]


def stratified_split(df: pd.DataFrame, ratios: tuple[float, float, float], seed: int) -> pd.DataFrame:
    """Assign train/val/test with exact per-stratum counts (stratum = class + subtype)."""
    if len(ratios) != 3 or not np.isclose(sum(ratios), 1.0):
        raise ValueError(f"ratios must be 3 values summing to 1, got {ratios}")
    subtype = df["subtype"] if "subtype" in df else ""
    strata = (df["class"] + "/" + subtype).to_numpy()
    rng = np.random.default_rng(seed)
    split = np.empty(len(df), dtype=object)
    for key in sorted(set(strata)):
        idx = rng.permutation(np.flatnonzero(strata == key))
        n_train = round(len(idx) * ratios[0])
        n_val = round(len(idx) * ratios[1])
        split[idx[:n_train]] = "train"
        split[idx[n_train : n_train + n_val]] = "val"
        split[idx[n_train + n_val :]] = "test"
    return df.assign(split=split)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--cap", type=int, default=DEFAULT_CAP)
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    args = parser.parse_args()

    if not MANIFEST_PATH.exists():
        raise SystemExit(f"{MANIFEST_PATH} not found; run `python -m ml.prep.build_manifest` first.")
    manifest = pd.read_csv(MANIFEST_PATH, keep_default_na=False)
    kept = manifest[manifest["status"] == "keep"]
    selected = select_capped(kept, args.cap, DEFAULT_B3_QUOTA, args.seed)
    result = stratified_split(selected, DEFAULT_RATIOS, args.seed)
    result.to_csv(SPLITS_PATH, index=False)

    table = pd.crosstab(result["class"], result["split"], margins=True, margins_name="TOTAL")
    print(f"Wrote {len(result)} rows to {SPLITS_PATH}\n")
    print(table.reindex(index=[*CLASSES, "TOTAL"], columns=[*SPLIT_NAMES, "TOTAL"]).to_string())
    b3 = result[result["class"] == "b3"]
    print("\nB3 subtypes:\n" + pd.crosstab(b3["subtype"], b3["split"]).to_string())


if __name__ == "__main__":
    main()
