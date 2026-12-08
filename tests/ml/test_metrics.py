import numpy as np
import pytest

from ml.train.metrics import class_weights, evaluate

CLASSES = ("organik", "plastik", "kertas", "logam", "kaca", "b3")


def test_class_weights_are_inverse_frequency_with_mean_one():
    w = class_weights(np.array([100, 200, 400]))
    assert w.mean() == pytest.approx(1.0)
    assert w[0] / w[1] == pytest.approx(2.0)
    assert w[1] / w[2] == pytest.approx(2.0)


def test_class_weights_rejects_empty_class():
    with pytest.raises(ValueError):
        class_weights(np.array([10, 0, 5]))


def test_evaluate_perfect_predictions():
    y = np.array([0, 1, 2, 3, 4, 5])
    m = evaluate(y, y, CLASSES)
    assert m["macro_f1"] == pytest.approx(1.0)
    assert m["recall_b3"] == pytest.approx(1.0)
    assert m["category_accuracy"] == pytest.approx(1.0)


def test_evaluate_category_accuracy_ignores_mistakes_within_anorganik():
    y_true = np.array([1, 2, 5, 5])  # plastik, kertas, b3, b3
    y_pred = np.array([2, 1, 5, 0])  # swapped within anorganik; one b3 -> organik
    m = evaluate(y_true, y_pred, CLASSES)
    assert m["category_accuracy"] == pytest.approx(0.75)
    assert m["recall_b3"] == pytest.approx(0.5)
    assert m["meets_target"] is False
    assert len(m["confusion_matrix"]) == 6
