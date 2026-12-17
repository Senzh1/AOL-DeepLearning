import argparse
import json
import shutil
import time
from pathlib import Path

import torch
from ultralytics import YOLO

from ml.config import CLASSES, EXTRA_SOURCES, RUNS_DIR
from ml.data import (
    add_low_resolution,
    add_yolo_source,
    build_yolo,
    find_coco_root,
    find_source,
    ground_truth_boxes,
    list_images,
    summarize,
    write_config,
)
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


def choose_threshold(model: YOLO, base: Path, splits: list[str], args, device: str) -> dict:
    truths, predictions = [], []
    for split in splits:
        truth, predicted = collect(model, list_images(base / split / "images"), args.imgsz, args.batch, device)
        truths += truth
        predictions += predicted
    return best_threshold(truths, predictions, min_precision=args.min_precision)


def evaluate(model: YOLO, base: Path, splits: list[str], args, device: str, out: Path, tag: str, threshold: float) -> dict:
    report = {}
    for split in splits:
        config = write_config(base, f"eval_{split}.yaml", [split], [split])
        result = model.val(data=str(config), split="val", imgsz=args.imgsz, batch=args.batch, device=device.split(",")[0],
                           project=str(out), name=f"eval_{tag}_{split}", exist_ok=True, plots=True, verbose=False)
        truth, predicted = collect(model, list_images(base / split / "images"), args.imgsz, args.batch, device)
        report[split] = {
            **box_metrics(result),
            "violation": violation_report(truth, predicted, threshold),
            "sweep": sweep(truth, predicted),
        }
    return report


def build_dataset(args, base: Path) -> tuple[Path, list[str], list[str]]:
    config = build_yolo(find_coco_root(args.data_root), base)
    if not args.extra:
        return config, ["val"], ["test"]
    for source in EXTRA_SOURCES:
        print(source.slug, add_yolo_source(source, find_source(args.data_root, source), base), flush=True)
    add_low_resolution(base, "val", "val_low")
    add_low_resolution(base, "test", "test_low")
    add_low_resolution(base, "train", "train_low")
    config = write_config(base, "data.yaml", ["train", "train_low"], ["val", "val_low"])
    return config, ["val", "val_low"], ["test", "test_low", "test_extra"]


def train(args) -> dict:
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    device = pick_device()
    base = args.work.resolve() if args.work else out / "dataset"
    config, val_splits, test_splits = build_dataset(args, base)
    dataset = {folder.name: summarize(folder / "images") for folder in sorted(base.iterdir()) if (folder / "images").is_dir()}
    print(json.dumps({"device": device, "dataset": dataset}, indent=2), flush=True)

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

    chosen = choose_threshold(best, base, val_splits, args, device)
    tests = evaluate(best, base, test_splits, args, device, out, "baru", chosen["threshold"])
    baseline = None
    if args.baseline:
        weights_before = sorted(args.data_root.rglob(args.baseline))
        if not weights_before:
            raise FileNotFoundError(f"{args.baseline} not found under {args.data_root}")
        before = YOLO(str(weights_before[0]))
        baseline = evaluate(before, base, test_splits, args, device, out, "lama", args.baseline_conf)

    onnx_path = Path(best.export(format="onnx", imgsz=args.imgsz, simplify=True, dynamic=True))
    shutil.copy2(weights, out / "best.pt")
    shutil.copy2(onnx_path, out / "best.onnx")

    report = {
        "model": args.model,
        "args": {k: str(v) if isinstance(v, Path) else v for k, v in vars(args).items()},
        "device": device,
        "train_hours": round(hours, 3),
        "classes": list(CLASSES),
        "dataset": dataset,
        "validation": chosen,
        "tests": tests,
        "baseline": baseline,
    }
    (out / "metrics.json").write_text(json.dumps(report, indent=2))
    for split in test_splits:
        for tag, result in (("baru", tests), ("lama", baseline)):
            if result:
                row = result[split]
                violation = {k: round(row["violation"][k], 3) for k in ("threshold", "precision", "recall", "f1", "wrong_ticket_rate")}
                print(split, tag, round(row["map50"], 3), round(row["map50_95"], 3), violation, flush=True)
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
    p.add_argument("--extra", action="store_true")
    p.add_argument("--baseline", default="")
    p.add_argument("--baseline-conf", type=float, default=0.25)
    p.add_argument("--seed", type=int, default=42)
    return p.parse_args(argv)


if __name__ == "__main__":
    train(parse_args())
