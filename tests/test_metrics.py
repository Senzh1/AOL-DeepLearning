import pytest

from ml.metrics import THRESHOLDS, best_threshold, image_level, sweep


def test_image_level_counts():
    truth = [True, True, True, False, False, False]
    scores = [0.9, 0.6, 0.2, 0.7, 0.1, 0.0]
    row = image_level(truth, scores, 0.5)
    assert (row["tp"], row["fp"], row["fn"], row["tn"]) == (2, 1, 1, 2)
    assert row["precision"] == pytest.approx(2 / 3)
    assert row["recall"] == pytest.approx(2 / 3)
    assert row["f1"] == pytest.approx(2 / 3)
    assert row["false_alarm_rate"] == pytest.approx(1 / 3)
    assert row["threshold"] == 0.5


def test_image_level_threshold_is_inclusive():
    row = image_level([True], [0.5], 0.5)
    assert row["tp"] == 1


def test_image_level_no_positives():
    row = image_level([False, False, False], [0.9, 0.1, 0.2], 0.5)
    assert (row["tp"], row["fp"], row["fn"], row["tn"]) == (0, 1, 0, 2)
    assert row["precision"] == 0.0
    assert row["recall"] == 0.0
    assert row["f1"] == 0.0
    assert row["false_alarm_rate"] == pytest.approx(1 / 3)


def test_image_level_no_negatives():
    row = image_level([True, True], [0.9, 0.1], 0.5)
    assert (row["tp"], row["fp"], row["fn"], row["tn"]) == (1, 0, 1, 0)
    assert row["precision"] == 1.0
    assert row["recall"] == 0.5
    assert row["false_alarm_rate"] == 0.0


def test_image_level_empty():
    row = image_level([], [], 0.5)
    assert (row["tp"], row["fp"], row["fn"], row["tn"]) == (0, 0, 0, 0)
    assert row["f1"] == 0.0


def test_sweep_length_and_order():
    rows = sweep([True, False], [0.8, 0.3])
    assert len(rows) == len(THRESHOLDS) == 19
    assert [r["threshold"] for r in rows] == list(THRESHOLDS)
    assert THRESHOLDS[0] == 0.05 and THRESHOLDS[-1] == 0.95
    assert len(sweep([True], [0.5], thresholds=[0.1, 0.2])) == 2


def test_best_threshold_picks_max_f1():
    truth = [True, True, False, False]
    scores = [0.9, 0.6, 0.4, 0.1]
    best = best_threshold(truth, scores, thresholds=[0.3, 0.5, 0.7])
    assert best["threshold"] == 0.5
    assert best["f1"] == 1.0


def test_best_threshold_respects_min_recall():
    truth = [True] * 4 + [False] * 6
    scores = [0.9, 0.8, 0.3, 0.3, 0.35, 0.4, 0.25, 0.3, 0.45, 0.22]
    thresholds = [0.2, 0.5]
    free = best_threshold(truth, scores, thresholds=thresholds)
    assert free["threshold"] == 0.5
    constrained = best_threshold(truth, scores, thresholds=thresholds, min_recall=0.9)
    assert constrained["threshold"] == 0.2
    assert constrained["recall"] >= 0.9


def test_best_threshold_falls_back_when_recall_unreachable_and_breaks_ties_by_false_alarms():
    truth = [True, False]
    scores = [0.1, 0.9]
    best = best_threshold(truth, scores, thresholds=[0.5, 0.95], min_recall=1.0)
    assert best["f1"] == 0.0
    assert best["threshold"] == 0.95

