import argparse
import json
import shutil
import time
from pathlib import Path

import numpy as np
import torch
from ultralytics import YOLO

from ml.config import CLASSES, RUNS_DIR
from ml.data import build_cctv, find_cctv, find_dfire, ground_truth, list_images, summarize, write_dfire_yaml
from ml.metrics import best_threshold, image_level, sweep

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


def image_scores(model: YOLO, images: list[Path], imgsz: int, batch: int, device: str) -> dict[str, np.ndarray]:
    scores = {name: np.zeros(len(images)) for name in CLASSES}
    first = device.split(",")[0]
    for start in range(0, len(images), batch):
        chunk = [str(p) for p in images[start : start + batch]]
        results = model.predict(chunk, conf=SCORE_CONF, imgsz=imgsz, device=first, verbose=False)
        for offset, result in enumerate(results):
            if result.boxes is None or len(result.boxes) == 0:
                continue
            cls = result.boxes.cls.cpu().numpy().astype(int)
            conf = result.boxes.conf.cpu().numpy()
            for i, name in enumerate(CLASSES):
                if np.any(cls == i):
                    scores[name][start + offset] = float(conf[cls == i].max())
    scores["any"] = np.maximum(scores["smoke"], scores["fire"])
    return scores


def alert_report(val_truth, val_scores, test_truth, test_scores) -> dict:
    report = {}
    for key in ("any", "smoke", "fire"):
        chosen = best_threshold(val_truth[key], val_scores[key])
        report[key] = {
            "threshold": chosen["threshold"],
            "val": chosen,
            "test": image_level(test_truth[key], test_scores[key], chosen["threshold"]),
            "test_sweep": sweep(test_truth[key], test_scores[key]),
        }
    return report


def evaluate_cctv(model: YOLO, data_root: Path, work: Path, args, device: str, thresholds: dict) -> dict | None:
    try:
        src = find_cctv(data_root)
    except FileNotFoundError:
        return None
    config = build_cctv(src, work / "cctv")
    result = model.val(data=str(config), split="val", imgsz=args.imgsz, batch=args.batch, device=device.split(",")[0],
                       project=str(work), name="eval_cctv", exist_ok=True, plots=True, verbose=False)
    images = list_images(work / "cctv" / "images")
    truth = ground_truth(images)
    scores = image_scores(model, images, args.imgsz, args.batch, device)
    alerts = {key: image_level(truth[key], scores[key], thresholds[key]) for key in ("any", "smoke", "fire")}
    return {"dataset": summarize(work / "cctv" / "images"), "box": box_metrics(result), "alerts": alerts}


def train(args) -> dict:
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    device = pick_device()
    base = find_dfire(args.data_root)
    config = write_dfire_yaml(base, out / "dfire.yaml")
    dataset = {split: summarize(base / split / "images") for split in ("train", "val", "test")}
    print(json.dumps({"device": device, "dfire": str(base), "dataset": dataset}, indent=2), flush=True)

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
        close_mosaic=10,
        mixup=0.1,
        degrees=5.0,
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

    val_images = list_images(base / "val" / "images")
    test_images = list_images(base / "test" / "images")
    if args.fraction < 1:
        val_images = val_images[: max(8, int(len(val_images) * args.fraction))]
        test_images = test_images[: max(8, int(len(test_images) * args.fraction))]
    alerts = alert_report(
        ground_truth(val_images), image_scores(best, val_images, args.imgsz, args.batch, device),
        ground_truth(test_images), image_scores(best, test_images, args.imgsz, args.batch, device),
    )
    thresholds = {key: alerts[key]["threshold"] for key in alerts}
    cctv = evaluate_cctv(best, args.data_root, out, args, device, thresholds)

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
        "alerts": alerts,
        "cctv": cctv,
    }
    (out / "metrics.json").write_text(json.dumps(report, indent=2))
    summary = {
        "test_map50": report["test"]["map50"],
        "test_map50_95": report["test"]["map50_95"],
        "test_per_class": report["test"]["per_class"],
        "alert_any_test": {k: alerts["any"]["test"][k] for k in ("threshold", "recall", "precision", "false_alarm_rate")},
        "cctv_map50": cctv["box"]["map50"] if cctv else None,
    }
    print(json.dumps(summary, indent=2), flush=True)
    return report


def parse_args(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--data-root", type=Path, required=True)
    p.add_argument("--out", type=Path, default=RUNS_DIR / "yolo11s")
    p.add_argument("--model", default="yolo11s.pt")
    p.add_argument("--epochs", type=int, default=100)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--batch", type=int, default=32)
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--patience", type=int, default=25)
    p.add_argument("--lr", type=float, default=0.001)
    p.add_argument("--fraction", type=float, default=1.0)
    p.add_argument("--seed", type=int, default=42)
    return p.parse_args(argv)


if __name__ == "__main__":
    train(parse_args())
