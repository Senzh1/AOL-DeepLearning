import pytest

from ml.config import HELM, NO_HELM
from ml.metrics import best_threshold, image_violations, iou, sweep, violation_report

A = (0.0, 0.0, 10.0, 10.0)
B = (100.0, 100.0, 110.0, 110.0)
C = (200.0, 0.0, 210.0, 10.0)


def test_iou():
    assert iou(A, A) == 1.0
    assert iou(A, B) == 0.0
    assert iou(A, (5.0, 0.0, 15.0, 10.0)) == pytest.approx(50 / 150)
    assert iou((0, 0, 0, 0), (0, 0, 0, 0)) == 0.0


def test_true_positive_wrong_ticket_and_background():
    truth = [(NO_HELM, A), (HELM, B)]
    prediction = [(NO_HELM, 0.9, A), (NO_HELM, 0.8, B), (NO_HELM, 0.7, C), (HELM, 0.9, B)]
    counts = image_violations(truth, prediction, 0.5)
    assert counts == {"tp": 1, "wrong": 1, "background": 1, "fn": 0, "flagged": 3}


def test_threshold_and_missed_violation():
    truth = [(NO_HELM, A), (NO_HELM, B)]
    prediction = [(NO_HELM, 0.9, A), (NO_HELM, 0.3, B)]
    assert image_violations(truth, prediction, 0.5) == {"tp": 1, "wrong": 0, "background": 0, "fn": 1, "flagged": 1}


def test_each_ground_truth_matched_once():
    truth = [(NO_HELM, A)]
    prediction = [(NO_HELM, 0.9, A), (NO_HELM, 0.8, (1.0, 0.0, 11.0, 10.0))]
    counts = image_violations(truth, prediction, 0.5)
    assert counts["tp"] == 1 and counts["background"] == 1


def test_report_aggregates_images():
    truths = [[(NO_HELM, A)], [(HELM, A)], []]
    predictions = [[(NO_HELM, 0.9, A)], [(NO_HELM, 0.9, A)], []]
    report = violation_report(truths, predictions, 0.5)
    assert report["tp"] == 1 and report["wrong"] == 1 and report["flagged"] == 2
    assert report["precision"] == 0.5
    assert report["recall"] == 1.0
    assert report["wrong_ticket_rate"] == 0.5
    assert report["f1"] == pytest.approx(2 / 3)


def test_empty_report_has_zero_rates():
    report = violation_report([[]], [[]], 0.5)
    assert report["precision"] == report["recall"] == report["f1"] == report["wrong_ticket_rate"] == 0.0


def test_sweep_and_best_threshold():
    truths = [[(NO_HELM, A), (HELM, B)]]
    predictions = [[(NO_HELM, 0.9, A), (NO_HELM, 0.4, B)]]
    rows = sweep(truths, predictions, thresholds=(0.3, 0.5))
    assert [r["flagged"] for r in rows] == [2, 1]
    best = best_threshold(truths, predictions, thresholds=(0.3, 0.5))
    assert best["threshold"] == 0.5 and best["precision"] == 1.0
    strict = best_threshold(truths, predictions, thresholds=(0.3, 0.5), min_precision=0.99)
    assert strict["threshold"] == 0.5


def test_best_threshold_falls_back_when_nothing_eligible():
    truths = [[(HELM, A)]]
    predictions = [[(NO_HELM, 0.9, A)]]
    best = best_threshold(truths, predictions, thresholds=(0.5,), min_precision=0.9)
    assert best["threshold"] == 0.5
