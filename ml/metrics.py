import numpy as np

from ml.config import NO_HELM

THRESHOLDS = tuple(round(t, 2) for t in np.arange(0.05, 0.96, 0.05))

Box = tuple[float, float, float, float]
Truth = list[tuple[int, Box]]
Prediction = list[tuple[int, float, Box]]


def iou(a: Box, b: Box) -> float:
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    if inter <= 0:
        return 0.0
    area_a = max(0.0, a[2] - a[0]) * max(0.0, a[3] - a[1])
    area_b = max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])
    union = area_a + area_b - inter
    return inter / union if union > 0 else 0.0


def image_violations(truth: Truth, prediction: Prediction, threshold: float, iou_thr: float = 0.5) -> dict:
    flagged = sorted((p for p in prediction if p[0] == NO_HELM and p[1] >= threshold), key=lambda p: -p[1])
    used: set[int] = set()
    tp = wrong = background = 0
    for _, _, box in flagged:
        best, best_iou = None, iou_thr
        for j, (_, gt_box) in enumerate(truth):
            if j in used:
                continue
            overlap = iou(box, gt_box)
            if overlap >= best_iou:
                best, best_iou = j, overlap
        if best is None:
            background += 1
            continue
        used.add(best)
        if truth[best][0] == NO_HELM:
            tp += 1
        else:
            wrong += 1
    total = sum(1 for cls, _ in truth if cls == NO_HELM)
    return {"tp": tp, "wrong": wrong, "background": background, "fn": total - tp, "flagged": len(flagged)}


def summarize_counts(counts: dict, threshold: float) -> dict:
    flagged = counts["flagged"]
    actual = counts["tp"] + counts["fn"]
    precision = counts["tp"] / flagged if flagged else 0.0
    recall = counts["tp"] / actual if actual else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {
        "threshold": float(threshold),
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "wrong_ticket_rate": counts["wrong"] / flagged if flagged else 0.0,
        **counts,
    }


def violation_report(truths: list[Truth], predictions: list[Prediction], threshold: float, iou_thr: float = 0.5) -> dict:
    total = {"tp": 0, "wrong": 0, "background": 0, "fn": 0, "flagged": 0}
    for truth, prediction in zip(truths, predictions):
        for key, value in image_violations(truth, prediction, threshold, iou_thr).items():
            total[key] += value
    return summarize_counts(total, threshold)


def sweep(truths, predictions, thresholds=THRESHOLDS, iou_thr: float = 0.5) -> list[dict]:
    return [violation_report(truths, predictions, t, iou_thr) for t in thresholds]


def best_threshold(truths, predictions, thresholds=THRESHOLDS, min_precision: float = 0.0, iou_thr: float = 0.5) -> dict:
    rows = sweep(truths, predictions, thresholds, iou_thr)
    eligible = [r for r in rows if r["precision"] >= min_precision and r["flagged"]] or rows
    return max(eligible, key=lambda r: (r["f1"], -r["wrong_ticket_rate"]))
