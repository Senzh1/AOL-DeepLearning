"""Build the Rust-vs-Python parity fixture (backend/tests/fixtures/parity_reference.json).

Reference pipeline = PIL + numpy + onnxruntime, mirroring the Rust preprocessing.
Run from Code/:  python ml/scripts/make_parity_reference.py
"""
import csv
import hashlib
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]  # Code/
MODEL_DIR = ROOT / "ml/models/mnv3_v1"
OUT = ROOT / "backend/tests/fixtures/parity_reference.json"
PER_CLASS = 10
ORIENTATION_TAG = 274

labels = json.loads((MODEL_DIR / "labels.json").read_text(encoding="utf-8"))
CLASSES = labels["classes"]
MEAN = np.array(labels["mean"], dtype=np.float32).reshape(3, 1, 1)
STD = np.array(labels["std"], dtype=np.float32).reshape(3, 1, 1)
SIZE = labels["input_size"]
RESIZE = labels["resize"]


def preprocess(path: Path) -> np.ndarray:
    img = ImageOps.exif_transpose(Image.open(path))
    img = img.convert("RGB")
    w, h = img.size
    short, long_ = min(w, h), max(w, h)
    if short > RESIZE:
        # round(long*256/short) is equivalent to pack_for_kaggle's round(w*scale)
        # up to float ties.
        lw = round(long_ * RESIZE / short)
        size = (lw, RESIZE) if w >= h else (RESIZE, lw)
        img = img.resize(size, Image.LANCZOS)
        w, h = img.size
        short, long_ = min(w, h), max(w, h)
    if short != RESIZE:
        lw = int(RESIZE * long_ / short)
        size = (lw, RESIZE) if w >= h else (RESIZE, lw)
        img = img.resize(size, Image.BILINEAR)
        w, h = img.size
    left = int(round((w - SIZE) / 2.0))
    top = int(round((h - SIZE) / 2.0))
    img = img.crop((left, top, left + SIZE, top + SIZE))
    arr = np.asarray(img, dtype=np.float32).transpose(2, 0, 1) / 255.0
    return ((arr - MEAN) / STD)[None].astype(np.float32)


sess = ort.InferenceSession(str(MODEL_DIR / "model.onnx"), providers=["CPUExecutionProvider"])


def probs(path: Path) -> list:
    logits = sess.run(["logits"], {"input": preprocess(path)})[0][0].astype(np.float64)
    e = np.exp(logits - logits.max())
    return [float(x) for x in (e / e.sum())]


def entry(path: Path, label: str) -> dict:
    return {"path": path.relative_to(ROOT).as_posix(), "label": label, "probs": probs(path)}


def set_a() -> list:
    out = []
    for cls in CLASSES:
        files = sorted((ROOT / "ml/data/kaggle/images/test" / cls).glob("*.jpg"))[:PER_CLASS]
        out += [entry(f, cls) for f in files]
    return out


def set_b() -> list:
    rows = []
    with open(ROOT / "ml/data/splits.csv", newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["split"] == "test" and r["status"] == "keep":
                rows.append(r)
    rows.sort(key=lambda r: r["path"])
    out, counts = [], {c: 0 for c in CLASSES}
    for r in rows:
        cls = r["class"]
        if cls not in counts or counts[cls] >= PER_CLASS:
            continue
        p = ROOT / "ml/data/raw" / r["path"]
        if not p.exists():
            continue
        try:
            with Image.open(p) as im:
                if min(im.size) <= RESIZE or im.getexif().get(ORIENTATION_TAG, 1) != 1:
                    continue
        except OSError:
            continue
        out.append(entry(p, cls))
        counts[cls] += 1
    return out


def accuracy(items: list) -> float:
    ok = sum(CLASSES[int(np.argmax(i["probs"]))] == i["label"] for i in items)
    return ok / len(items)


if __name__ == "__main__":
    a, b = set_a(), set_b()
    sha = hashlib.sha256((MODEL_DIR / "model.onnx").read_bytes()).hexdigest()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"model_sha256": sha, "set_a": a, "set_b": b}, indent=1), encoding="utf-8")
    print(f"set_a={len(a)} set_b={len(b)}")
    print(f"reference top-1 accuracy: set_a={accuracy(a):.3f} set_b={accuracy(b):.3f}")
