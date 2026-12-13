import pytest

from ml.config import HELM, NO_HELM
from ml.violation import (
    Detection,
    ViolationConfig,
    ViolationTracker,
    evidence_box,
    is_rider,
    match_score,
    rider_flags,
)


def head(cls: int, x: float, conf: float = 0.9, y: float = 100.0, size: float = 20.0) -> Detection:
    return Detection(cls, conf, (x, y, x + size, y + size))


def tracker(**kwargs) -> ViolationTracker:
    return ViolationTracker(ViolationConfig(**{"conf": 0.4, "window": 4, "min_hits": 2, "max_missed": 2, **kwargs}))


def test_detection_geometry():
    d = Detection(NO_HELM, 0.5, (10.0, 20.0, 30.0, 60.0))
    assert d.width == 20 and d.height == 40 and d.center == (20.0, 40.0)


def test_invalid_config():
    with pytest.raises(ValueError):
        ViolationTracker(ViolationConfig(window=3, min_hits=4))
    with pytest.raises(ValueError):
        ViolationTracker(ViolationConfig(min_hits=0))


def test_confirms_after_min_hits_and_only_once():
    t = tracker()
    first = t.update([head(NO_HELM, 0)])
    assert first.level == "waspada" and first.violations == []
    second = t.update([head(NO_HELM, 10)])
    assert second.level == "pelanggaran"
    assert len(second.violations) == 1 and second.total == 1
    for x in (20, 30, 40):
        status = t.update([head(NO_HELM, x)])
        assert status.violations == [] and status.total == 1


def test_helmet_rider_never_violates():
    t = tracker()
    for x in range(0, 100, 10):
        status = t.update([head(HELM, x)])
        assert status.level == "aman" and status.violations == []
    assert status.helm == 1 and status.riders == 1


def test_low_confidence_ignored():
    t = tracker()
    for _ in range(5):
        status = t.update([head(NO_HELM, 0, conf=0.2)])
    assert status.total == 0 and status.riders == 0


def test_two_riders_counted_separately():
    t = tracker()
    t.update([head(NO_HELM, 0), head(NO_HELM, 500)])
    status = t.update([head(NO_HELM, 5), head(NO_HELM, 505)])
    assert status.total == 2
    assert {v.track_id for v in status.violations} == {1, 2}


def test_far_jump_starts_new_track():
    t = tracker()
    t.update([head(NO_HELM, 0)])
    status = t.update([head(NO_HELM, 400)])
    assert status.total == 0
    assert len(t.tracks) == 2


def test_track_dropped_after_max_missed_then_new_id():
    t = tracker(min_hits=3, window=4)
    t.update([head(NO_HELM, 0)])
    for _ in range(3):
        t.update([])
    assert t.tracks == []
    t.update([head(NO_HELM, 0)])
    assert t.tracks[0].id == 2


def test_short_gap_keeps_track():
    t = tracker(min_hits=2)
    t.update([head(NO_HELM, 0)])
    t.update([])
    status = t.update([head(NO_HELM, 10)])
    assert status.total == 1


def test_flicker_between_classes_uses_majority_window():
    t = tracker(window=4, min_hits=3)
    seq = [NO_HELM, HELM, NO_HELM, HELM, NO_HELM, NO_HELM]
    totals = [t.update([head(cls, i * 5)]).total for i, cls in enumerate(seq)]
    assert totals == [0, 0, 0, 0, 0, 1]


def test_best_evidence_box_is_highest_confidence():
    t = tracker()
    t.update([head(NO_HELM, 0, conf=0.95)])
    status = t.update([head(NO_HELM, 10, conf=0.6)])
    assert status.violations[0].conf == 0.95
    assert status.violations[0].box == (0, 100.0, 20, 120.0)


def test_reset():
    t = tracker()
    t.update([head(NO_HELM, 0)])
    t.update([head(NO_HELM, 0)])
    t.reset()
    assert t.total == 0 and t.tracks == [] and t.next_id == 1


def test_match_score_prefers_overlap():
    a = (0.0, 0.0, 10.0, 10.0)
    assert match_score(a, (2.0, 0.0, 12.0, 10.0), 3.0) > 1.0
    near = match_score(a, (15.0, 0.0, 25.0, 10.0), 3.0)
    assert 0 < near < 1
    assert match_score(a, (100.0, 0.0, 110.0, 10.0), 3.0) is None


def test_is_rider():
    bike = (100.0, 200.0, 160.0, 300.0)
    assert is_rider((120.0, 150.0, 140.0, 170.0), bike)
    assert not is_rider((400.0, 150.0, 420.0, 170.0), bike)
    assert not is_rider((120.0, 0.0, 140.0, 20.0), bike)
    assert not is_rider((120.0, 150.0, 140.0, 170.0), (0.0, 0.0, 0.0, 0.0))


def test_rider_flags():
    heads = [head(NO_HELM, 120, y=150), head(NO_HELM, 600, y=150)]
    assert rider_flags(heads, [(100.0, 200.0, 160.0, 300.0)]) == [True, False]
    assert rider_flags(heads, []) == [False, False]


def test_evidence_box_expands_and_clips():
    assert evidence_box((100.0, 100.0, 120.0, 120.0), 1000, 1000) == (0, 70, 220, 370)
    assert evidence_box((500.0, 500.0, 560.0, 560.0), 1000, 1000) == (380, 410, 680, 890)
    assert evidence_box((990.0, 990.0, 1000.0, 1000.0), 1000, 1000) == (780, 700, 1000, 1000)
    assert evidence_box((0.0, 0.0, 20.0, 20.0), 50, 50) == (0, 0, 50, 50)
    assert evidence_box((10.0, 10.0, 10.0, 10.0), 1, 1) == (0, 0, 1, 1)
