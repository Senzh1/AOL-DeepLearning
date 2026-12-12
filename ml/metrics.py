import numpy as np

THRESHOLDS = tuple(round(t, 2) for t in np.arange(0.05, 0.96, 0.05))


def image_level(truth, scores, threshold: float) -> dict:
    truth = np.asarray(truth, dtype=bool)
    alert = np.asarray(scores, dtype=np.float64) >= threshold
    tp = int(np.sum(alert & truth))
    fp = int(np.sum(alert & ~truth))
    fn = int(np.sum(~alert & truth))
    tn = int(np.sum(~alert & ~truth))
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {
        "threshold": float(threshold),
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "false_alarm_rate": fp / (fp + tn) if fp + tn else 0.0,
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "tn": tn,
    }


def sweep(truth, scores, thresholds=THRESHOLDS) -> list[dict]:
    return [image_level(truth, scores, t) for t in thresholds]


def best_threshold(truth, scores, thresholds=THRESHOLDS, min_recall: float = 0.0) -> dict:
    rows = sweep(truth, scores, thresholds)
    eligible = [r for r in rows if r["recall"] >= min_recall] or rows
    return max(eligible, key=lambda r: (r["f1"], -r["false_alarm_rate"]))
