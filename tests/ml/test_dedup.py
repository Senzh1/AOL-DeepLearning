import numpy as np
from PIL import Image

from ml.prep.dedup import compute_phash, group_duplicates


def test_identical_hashes_are_grouped_and_first_is_kept():
    result = group_duplicates(np.array([0b1010, 0b1010], dtype=np.uint64), ["a", "a"], threshold=0)
    assert result.keep.tolist() == [True, False]
    assert result.dup_of.tolist() == [-1, 0]
    assert not result.conflict.any()


def test_near_duplicates_within_threshold_are_grouped():
    hashes = np.array([0, 0b111, 0b1111_1111], dtype=np.uint64)  # distances to 0: 3 and 8
    result = group_duplicates(hashes, ["a", "a", "a"], threshold=4)
    assert result.keep.tolist() == [True, False, True]
    assert result.dup_of.tolist() == [-1, 0, -1]


def test_duplicates_with_different_labels_are_flagged_as_conflict():
    hashes = np.array([5, 5, 99999], dtype=np.uint64)
    result = group_duplicates(hashes, ["kaca", "plastik", "kaca"], threshold=0)
    assert result.conflict.tolist() == [True, True, False]
    assert result.keep.tolist() == [False, False, True]


def test_group_duplicates_handles_empty_input():
    result = group_duplicates(np.array([], dtype=np.uint64), [], threshold=4)
    assert result.keep.size == 0


def test_compute_phash_is_stable_across_resave(tmp_path):
    rng = np.random.default_rng(0)
    img = Image.fromarray(rng.integers(0, 255, (120, 160, 3), dtype=np.uint8))
    a, b = tmp_path / "a.png", tmp_path / "b.jpg"
    img.save(a)
    img.save(b, quality=90)

    ha, hb = compute_phash(a), compute_phash(b)

    assert ha.error is None and hb.error is None
    assert (ha.width, ha.height) == (160, 120)
    assert bin(ha.phash ^ hb.phash).count("1") <= 4


def test_compute_phash_reports_corrupt_file(tmp_path):
    bad = tmp_path / "bad.jpg"
    bad.write_bytes(b"not an image")
    result = compute_phash(bad)
    assert result.phash is None
    assert result.error
