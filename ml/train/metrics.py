"""Framework-free helpers for training: class weights and evaluation metrics."""

import numpy as np
from sklearn.metrics import confusion_matrix, f1_score, recall_score

from ml.prep.mapping import CATEGORY

TARGET_MACRO_F1 = 0.85
TARGET_RECALL_B3 = 0.90


def class_weights(counts: np.ndarray) -> np.ndarray:
    """Inverse-frequency weights normalised to mean 1 (for weighted cross-entropy)."""
    counts = np.asarray(counts, dtype=np.float64)
    if (counts <= 0).any():
        raise ValueError(f"every class needs at least one training image, got {counts.tolist()}")
    inv = 1.0 / counts
    return inv / inv.mean()


def evaluate(y_true: np.ndarray, y_pred: np.ndarray, classes: tuple[str, ...]) -> dict:
    """Macro F1, per-class recall, B3 recall and 3-category accuracy."""
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    labels = list(range(len(classes)))
    recalls = recall_score(y_true, y_pred, labels=labels, average=None, zero_division=0)
    macro_f1 = float(f1_score(y_true, y_pred, labels=labels, average="macro", zero_division=0))
    to_cat = np.array([CATEGORY[c] for c in classes])
    recall_b3 = float(recalls[classes.index("b3")])
    return {
        "macro_f1": macro_f1,
        "accuracy": float(np.mean(y_true == y_pred)),
        "category_accuracy": float(np.mean(to_cat[y_true] == to_cat[y_pred])),
        "recall_b3": recall_b3,
        "recall_per_class": {c: float(r) for c, r in zip(classes, recalls)},
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=labels).tolist(),
        "meets_target": bool(macro_f1 >= TARGET_MACRO_F1 and recall_b3 >= TARGET_RECALL_B3),
    }
