import argparse
import json
import shutil
import time
from pathlib import Path

import torch
from ultralytics import YOLO

from ml.config import CLASSES, RUNS_DIR
from ml.data import build_yolo, find_coco_root, ground_truth_boxes, list_images, summarize
from ml.metrics import best_threshold, sweep, violation_report

SCORE_CONF = 0.05


def pick_device() -> str:
    count = torch.cuda.device_count()
    if count == 0:
        return "cpu"
    return ",".join(str(i) for i in range(count))


def box_metrics(result) -> dict:
    box = result.box
    per_class = {}
    for i, cls in enumerate(box.ap_class_index):
        p, r, ap50, ap = box.class_result(i)
        per_class[CLASSES[int(cls)]] = {"precision": float(p), "recall": float(r), "map50": float(ap50), "map50_95": float(ap)}
    return {
        "precision": float(box.mp),
        "recall": float(box.mr),
        "map50": float(box.map50),
        "map50_95": float(box.map),
        "per_class": per_class,
    }


def collect(model: YOLO, images: list[Path], imgsz: int, batch: int, device: str):
    truths, predictions = [], []
    first = device.split(",")[0]
    for start in range(0, len(images), batch):
        chunk = images[start : start + batch]
        results = model.predict([str(p) for p in chunk], conf=SCORE_CONF, imgsz=imgsz, device=first, verbose=False)
        for image, result in zip(chunk, results):
            height, width = result.orig_shape
            truths.append(ground_truth_boxes(image, width, height))
            boxes = result.boxes
            if boxes is None or len(boxes) == 0:
                predictions.append([])
                continue
            predictions.append([
                (int(c), float(p), tuple(float(v) for v in xyxy))
                for c, p, xyxy in zip(boxes.cls.tolist(), boxes.conf.tolist(), boxes.xyxy.tolist())
            ])
    return truths, predictions


def violation_metrics(model: YOLO, base: Path, args, device: str) -> dict:
    val_truth, val_pred = collect(model, list_images(base / "val" / "images"), args.imgsz, args.batch, device)
    test_truth, test_pred = collect(model, list_images(base / "test" / "images"), args.imgsz, args.batch, device)
    chosen = best_threshold(val_truth, val_pred, min_precision=args.min_precision)
    return {
        "threshold": chosen["threshold"],
        "val": chosen,
        "test": violation_report(test_truth, test_pred, chosen["threshold"]),
        "test_sweep": sweep(test_truth, test_pred),
    }


def train(args) -> dict:
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    device = pick_device()
    src = find_coco_root(args.data_root)
    base = args.work.resolve() if args.work else out / "dataset"
    config = build_yolo(src, base)
    dataset = {split: summarize(base / split / "images") for split in ("train", "val", "test")}
    print(json.dumps({"device": device, "source": str(src), "dataset": dataset}, indent=2), flush=True)

    model = YOLO(args.model)
    started = time.time()
    model.train(
        data=str(config),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=device,
        workers=args.workers,
        project=str(out),
        name="train",
        exist_ok=True,
        patience=args.patience,
        optimizer="AdamW",
        lr0=args.lr,
        cos_lr=True,
        close_mosaic=15,
        mixup=0.05,
        degrees=3.0,
        scale=0.5,
        translate=0.1,
        fliplr=0.5,
        hsv_h=0.015,
        hsv_s=0.6,
        hsv_v=0.4,
        fraction=args.fraction,
        seed=args.seed,
        plots=True,
        verbose=True,
    )
    hours = (time.time() - started) / 3600
    weights = out / "train" / "weights" / "best.pt"
    best = YOLO(str(weights))
    first = device.split(",")[0]

    val_result = best.val(data=str(config), split="val", imgsz=args.imgsz, batch=args.batch, device=first,
                          project=str(out), name="eval_val", exist_ok=True, plots=True, verbose=False)
    test_result = best.val(data=str(config), split="test", imgsz=args.imgsz, batch=args.batch, device=first,
                           project=str(out), name="eval_test", exist_ok=True, plots=True, verbose=False)
    violations = violation_metrics(best, base, args, device)

    onnx_path = Path(best.export(format="onnx", imgsz=args.imgsz, simplify=True, dynamic=False))
    shutil.copy2(weights, out / "best.pt")
    shutil.copy2(onnx_path, out / "best.onnx")

    report = {
        "model": args.model,
        "args": {k: str(v) if isinstance(v, Path) else v for k, v in vars(args).items()},
        "device": device,
        "train_hours": round(hours, 3),
        "classes": list(CLASSES),
        "dataset": dataset,
        "val": box_metrics(val_result),
        "test": box_metrics(test_result),
        "violations": violations,
    }
    (out / "metrics.json").write_text(json.dumps(report, indent=2))
    summary = {
        "test_map50": report["test"]["map50"],
        "test_map50_95": report["test"]["map50_95"],
        "test_per_class": report["test"]["per_class"],
        "violation_test": {k: violations["test"][k] for k in ("threshold", "precision", "recall", "f1", "wrong_ticket_rate")},
    }
    print(json.dumps(summary, indent=2), flush=True)
    return report


def parse_args(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--data-root", type=Path, required=True)
    p.add_argument("--out", type=Path, default=RUNS_DIR / "helm_yolo11s")
    p.add_argument("--work", type=Path)
    p.add_argument("--model", default="yolo11s.pt")
    p.add_argument("--epochs", type=int, default=150)
    p.add_argument("--imgsz", type=int, default=1280)
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--patience", type=int, default=40)
    p.add_argument("--lr", type=float, default=0.001)
    p.add_argument("--fraction", type=float, default=1.0)
    p.add_argument("--min-precision", type=float, default=0.85)
    p.add_argument("--seed", type=int, default=42)
    return p.parse_args(argv)


if __name__ == "__main__":
    train(parse_args())
