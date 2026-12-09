from dataclasses import dataclass
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image

DRAFT_SIZE = (64, 64)


@dataclass(frozen=True)
class HashResult:
    phash: int | None
    width: int | None
    height: int | None
    error: str | None


@dataclass(frozen=True)
class DedupResult:
    keep: np.ndarray
    dup_of: np.ndarray
    conflict: np.ndarray


def compute_phash(path: Path) -> HashResult:
    try:
        with Image.open(path) as img:
            width, height = img.size
            img.draft("RGB", DRAFT_SIZE)
            value = int(str(imagehash.phash(img.convert("RGB"))), 16)
        return HashResult(value, width, height, None)
    except Exception as exc:
        return HashResult(None, None, None, f"{type(exc).__name__}: {exc}")


def group_duplicates(hashes: np.ndarray, labels: list[str], threshold: int) -> DedupResult:
    hashes = np.asarray(hashes, dtype=np.uint64)
    n = hashes.size
    dup_of = np.full(n, -1, dtype=np.int64)
    for i in range(n):
        if dup_of[i] != -1:
            continue
        distances = np.bitwise_count(hashes[i + 1 :] ^ hashes[i])
        members = np.nonzero((distances <= threshold) & (dup_of[i + 1 :] == -1))[0] + i + 1
        dup_of[members] = i

    root = np.where(dup_of == -1, np.arange(n), dup_of)
    label_arr = np.asarray(labels, dtype=object)
    conflict = np.zeros(n, dtype=bool)
    for r in np.unique(root[dup_of != -1]):
        group = root == r
        if len(set(label_arr[group])) > 1:
            conflict |= group
    keep = (dup_of == -1) & ~conflict
    return DedupResult(keep=keep, dup_of=dup_of, conflict=conflict)
