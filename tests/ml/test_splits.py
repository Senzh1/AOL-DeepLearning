import pandas as pd
import pytest

from ml.prep.make_splits import b3_subtype, select_capped, stratified_split


def _frame(rows):
    return pd.DataFrame(rows, columns=["path", "class", "original_class"])


def _many(cls, original, n, prefix):
    return [(f"{prefix}{i}.jpg", cls, original) for i in range(n)]


@pytest.mark.parametrize(
    "original, expected",
    [("battery", "battery"), ("e-waste", "e_waste"), ("e_waste", "e_waste"), ("light_bulbs", "light_bulbs")],
)
def test_b3_subtype_normalises_names(original, expected):
    assert b3_subtype(original) == expected


def test_select_capped_limits_classes_and_keeps_small_ones():
    df = _frame(_many("kertas", "paper", 50, "k") + _many("organik", "biological", 10, "o"))

    out = select_capped(df, cap=20, b3_quota={}, seed=0)

    assert out["class"].value_counts().to_dict() == {"kertas": 20, "organik": 10}
    assert out["path"].is_unique


def test_select_capped_applies_b3_quota_per_subtype():
    df = _frame(
        _many("b3", "battery", 5, "bat")
        + _many("b3", "light_bulbs", 30, "lamp")
        + _many("b3", "e-waste", 30, "ew")
    )

    out = select_capped(df, cap=100, b3_quota={"battery": 10, "light_bulbs": 8, "e_waste": 8}, seed=0)

    assert out["subtype"].value_counts().to_dict() == {"light_bulbs": 8, "e_waste": 8, "battery": 5}


def test_select_capped_is_deterministic_and_does_not_mutate_input():
    df = _frame(_many("kaca", "glass", 40, "g"))
    before = df.copy()

    a = select_capped(df, cap=10, b3_quota={}, seed=1)
    b = select_capped(df, cap=10, b3_quota={}, seed=1)

    assert a["path"].tolist() == b["path"].tolist()
    pd.testing.assert_frame_equal(df, before)


def test_stratified_split_ratios_and_no_overlap():
    df = select_capped(
        _frame(_many("kaca", "glass", 100, "g") + _many("logam", "metal", 60, "m")),
        cap=1000,
        b3_quota={},
        seed=0,
    )

    out = stratified_split(df, ratios=(0.7, 0.15, 0.15), seed=0)

    counts = out.groupby(["class", "split"]).size().unstack()
    assert counts.loc["kaca"].to_dict() == {"test": 15, "train": 70, "val": 15}
    assert counts.loc["logam"].to_dict() == {"test": 9, "train": 42, "val": 9}
    assert out["path"].is_unique and len(out) == len(df)


def test_stratified_split_rejects_bad_ratios():
    with pytest.raises(ValueError):
        stratified_split(_frame(_many("kaca", "glass", 10, "g")), ratios=(0.5, 0.2, 0.2), seed=0)
