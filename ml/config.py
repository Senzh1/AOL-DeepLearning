from pathlib import Path

CLASSES = ("helm", "no_helm")
HELM, NO_HELM = 0, 1
LABELS = {"helm": "pakai helm", "no_helm": "tanpa helm"}

DATASET_SLUG = "edutjie/helmet-detection-in-indonesia"
COCO_NAME_MAP = {"helm": HELM, "no_helm": NO_HELM}
SPLIT_DIRS = {"train": "train", "val": "valid", "test": "test"}
COCO_FILE = "_annotations.coco.json"

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
RUNS_DIR = ROOT / "runs"

IMAGE_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".bmp", ".webp"})
SPLITS = ("train", "val", "test")
