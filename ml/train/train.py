"""Fine-tune MobileNetV3-Large / EfficientNet-B0 on the packed dataset and export ONNX.

Usage (Kaggle, from the cloned Code/ folder):
    python -m ml.train.train --data /kaggle/input/smart-waste-sorting-v1 --out /kaggle/working/run1
    python -m ml.train.train ... --limit 64 --epochs 1      # quick smoke test

Outputs in --out: best.pt, model.onnx, labels.json, metrics.json, history.csv, confusion_matrix.csv
"""

import argparse
import json
import random
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from PIL import Image
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision import models
from torchvision import transforms as T

from ml.prep.mapping import CATEGORY, CLASSES
from ml.train.metrics import class_weights, evaluate

IMG_SIZE = 224
RESIZE = 256
MEAN, STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)
LABEL_SMOOTHING = 0.1
WEIGHT_DECAY = 1e-4
ONNX_OPSET = 17


class CsvImageDataset(Dataset):
    def __init__(self, root: Path, frame: pd.DataFrame, transform):
        self.paths = [root / p for p in frame["path"]]
        self.labels = [CLASSES.index(c) for c in frame["class"]]
        self.transform = transform

    def __len__(self) -> int:
        return len(self.paths)

    def __getitem__(self, i):
        with Image.open(self.paths[i]) as img:
            return self.transform(img.convert("RGB")), self.labels[i]


def build_transform(train: bool):
    if train:
        return T.Compose(
            [
                T.RandomResizedCrop(IMG_SIZE, scale=(0.6, 1.0)),
                T.RandomHorizontalFlip(),
                T.RandomVerticalFlip(),
                T.RandomRotation(20),
                T.ColorJitter(0.3, 0.3, 0.3, 0.05),
                T.ToTensor(),
                T.Normalize(MEAN, STD),
            ]
        )
    return T.Compose([T.Resize(RESIZE), T.CenterCrop(IMG_SIZE), T.ToTensor(), T.Normalize(MEAN, STD)])


def build_model(name: str, num_classes: int, pretrained: bool = True) -> nn.Module:
    if name == "mobilenet_v3_large":
        weights = models.MobileNet_V3_Large_Weights.DEFAULT if pretrained else None
        model = models.mobilenet_v3_large(weights=weights)
        model.classifier[3] = nn.Linear(model.classifier[3].in_features, num_classes)
    elif name == "efficientnet_b0":
        weights = models.EfficientNet_B0_Weights.DEFAULT if pretrained else None
        model = models.efficientnet_b0(weights=weights)
        model.classifier[1] = nn.Linear(model.classifier[1].in_features, num_classes)
    else:
        raise ValueError(f"unknown model {name!r}")
    return model


def run_epoch(model, loader, device, criterion, optimizer=None, scaler=None):
    """One pass over `loader`; trains when an optimizer is given. Returns (loss, y_true, y_pred)."""
    training = optimizer is not None
    model.train(training)
    total_loss, targets, preds = 0.0, [], []
    with torch.set_grad_enabled(training):
        for x, y in loader:
            x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
            with torch.autocast(device_type=device.type, dtype=torch.float16, enabled=device.type == "cuda"):
                logits = model(x)
                loss = criterion(logits, y)
            if training:
                optimizer.zero_grad(set_to_none=True)
                scaler.scale(loss).backward()
                scaler.step(optimizer)
                scaler.update()
            total_loss += loss.item() * len(y)
            targets.append(y.cpu())
            preds.append(logits.argmax(1).cpu())
    return total_loss / len(loader.dataset), torch.cat(targets).numpy(), torch.cat(preds).numpy()


def seed_everything(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


def make_loaders(data: Path, args) -> dict[str, DataLoader]:
    frame = pd.read_csv(data / "splits.csv", keep_default_na=False)
    loaders = {}
    for split in ("train", "val", "test"):
        part = frame[frame["split"] == split]
        if args.limit:
            part = part.groupby("class", group_keys=False).head(max(1, args.limit // len(CLASSES)))
        ds = CsvImageDataset(data, part, build_transform(train=split == "train"))
        loaders[split] = DataLoader(
            ds, batch_size=args.batch_size, shuffle=split == "train", num_workers=args.workers, pin_memory=True
        )
    return loaders


def fit(model, loaders, device, args, out: Path) -> list[dict]:
    """Train with early stopping on validation macro F1; best weights saved to out/best.pt."""
    counts = np.bincount(loaders["train"].dataset.labels, minlength=len(CLASSES))
    weight = torch.tensor(class_weights(counts), dtype=torch.float32, device=device)
    criterion = nn.CrossEntropyLoss(weight=weight, label_smoothing=LABEL_SMOOTHING)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=WEIGHT_DECAY)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)
    scaler = torch.amp.GradScaler("cuda", enabled=device.type == "cuda")

    history, best_f1, stale = [], -1.0, 0
    for epoch in range(1, args.epochs + 1):
        start = time.time()
        train_loss, _, _ = run_epoch(model, loaders["train"], device, criterion, optimizer, scaler)
        val_loss, y_true, y_pred = run_epoch(model, loaders["val"], device, criterion)
        scheduler.step()
        m = evaluate(y_true, y_pred, CLASSES)
        history.append({"epoch": epoch, "train_loss": train_loss, "val_loss": val_loss,
                        "val_macro_f1": m["macro_f1"], "val_recall_b3": m["recall_b3"]})
        print(f"epoch {epoch:02d} train_loss {train_loss:.4f} val_loss {val_loss:.4f} "
              f"val_f1 {m['macro_f1']:.4f} val_recall_b3 {m['recall_b3']:.4f} ({time.time() - start:.0f}s)",
              flush=True)
        if m["macro_f1"] > best_f1:
            best_f1, stale = m["macro_f1"], 0
            torch.save(model.state_dict(), out / "best.pt")
        else:
            stale += 1
            if stale >= args.patience:
                print(f"early stopping after {epoch} epochs")
                break
    return history


def export_onnx(model: nn.Module, path: Path) -> None:
    model = model.eval().cpu()
    dummy = torch.randn(1, 3, IMG_SIZE, IMG_SIZE)
    kwargs = dict(input_names=["input"], output_names=["logits"], opset_version=ONNX_OPSET,
                  dynamic_axes={"input": {0: "batch"}, "logits": {0: "batch"}})
    try:
        torch.onnx.export(model, dummy, str(path), dynamo=False, **kwargs)
    except TypeError:  # torch < 2.5 has no `dynamo` argument
        torch.onnx.export(model, dummy, str(path), **kwargs)


def save_reports(out: Path, history: list[dict], val: dict, test: dict, args) -> None:
    pd.DataFrame(history).to_csv(out / "history.csv", index=False)
    pd.DataFrame(test["confusion_matrix"], index=CLASSES, columns=CLASSES).to_csv(out / "confusion_matrix.csv")
    labels = {"classes": list(CLASSES), "category": dict(CATEGORY), "mean": MEAN, "std": STD,
              "input_size": IMG_SIZE, "resize": RESIZE}
    (out / "labels.json").write_text(json.dumps(labels, indent=2))
    run_args = {k: str(v) if isinstance(v, Path) else v for k, v in vars(args).items()}
    (out / "metrics.json").write_text(json.dumps({"args": run_args, "val": val, "test": test}, indent=2))


def parse_args():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, required=True, help="folder containing splits.csv and images/")
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--model", default="mobilenet_v3_large", choices=["mobilenet_v3_large", "efficientnet_b0"])
    p.add_argument("--epochs", type=int, default=30)
    p.add_argument("--batch-size", type=int, default=64)
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--patience", type=int, default=6)
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--limit", type=int, default=0, help="use only ~N images per split (smoke test)")
    return p.parse_args()


def main() -> None:
    args = parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    seed_everything(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"device: {device}; model: {args.model}")

    loaders = make_loaders(args.data, args)
    model = build_model(args.model, len(CLASSES)).to(device)
    history = fit(model, loaders, device, args, args.out)

    model.load_state_dict(torch.load(args.out / "best.pt", map_location=device))
    criterion = nn.CrossEntropyLoss()
    _, yv, pv = run_epoch(model, loaders["val"], device, criterion)
    _, yt, pt = run_epoch(model, loaders["test"], device, criterion)
    val, test = evaluate(yv, pv, CLASSES), evaluate(yt, pt, CLASSES)
    save_reports(args.out, history, val, test, args)
    export_onnx(model, args.out / "model.onnx")

    print(json.dumps({k: test[k] for k in ("macro_f1", "recall_b3", "category_accuracy", "meets_target")}, indent=2))
    print(f"artifacts written to {args.out}")


if __name__ == "__main__":
    main()
