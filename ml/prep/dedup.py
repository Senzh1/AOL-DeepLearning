"""Perceptual-hash based duplicate detection across datasets."""

from dataclasses import dataclass
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image

DRAFT_SIZE = (64, 64)  # JPEG decode shortcut; phash downsamples to 32x32 anyway


@dataclass(frozen=True)
class HashResult:
    phash: int | None
    width: int | None
    height: int | None
    error: str | None


@dataclass(frozen=True)
class DedupResult:
    keep: np.ndarray  # bool: representative and not in a label conflict
    dup_of: np.ndarray  # int: index of the representative, -1 if itself a representative
    conflict: np.ndarray  # bool: its duplicate group contains different labels


def compute_phash(path: Path) -> HashResult:
    """64-bit perceptual hash plus original size; errors are returned, not raised."""
    try:
        with Image.open(path) as img:
            width, height = img.size
            img.draft("RGB", DRAFT_SIZE)
            value = int(str(imagehash.phash(img.convert("RGB"))), 16)
        return HashResult(value, width, height, None)
    except Exception as exc:  # corrupt/truncated/unsupported file
        return HashResult(None, None, None, f"{type(exc).__name__}: {exc}")


def group_duplicates(hashes: np.ndarray, labels: list[str], threshold: int) -> DedupResult:
    """Greedy grouping: each image joins the first earlier image within `threshold` bits.

    Input order is the priority order, so the first image of a group is kept.
    Groups whose members carry different labels are all marked as conflicts.
    """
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
