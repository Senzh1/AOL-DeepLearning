from pathlib import Path

CLASSES = ("smoke", "fire")
SMOKE, FIRE = 0, 1

DFIRE_SLUG = "sayedgamal99/smoke-fire-detection-yolo"
CCTV_SLUG = "simuletic/cctv-smoke-and-fire-emergency-detection-dataset"
CCTV_CLASS_MAP = {0: FIRE, 1: SMOKE}

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
RUNS_DIR = ROOT / "runs"

IMAGE_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".bmp", ".webp"})
SPLITS = ("train", "val", "test")
