from dataclasses import dataclass, field
from pathlib import Path

CLASSES = ("helm", "no_helm")
HELM, NO_HELM = 0, 1
LABELS = {"helm": "pakai helm", "no_helm": "tanpa helm"}

DATASET_SLUG = "edutjie/helmet-detection-in-indonesia"
COCO_NAME_MAP = {"helm": HELM, "no_helm": NO_HELM}
SPLIT_DIRS = {"train": "train", "val": "valid", "test": "test"}
COCO_FILE = "_annotations.coco.json"


@dataclass(frozen=True)
class YoloSource:
    slug: str
    class_map: dict[int, int]
    skip_classes: frozenset[int] = field(default_factory=frozenset)
    holdout: str | None = None

    @property
    def name(self) -> str:
        return self.slug.split("/")[1]


EXTRA_SOURCES = (
    YoloSource("aryanvaid13/indian-helmet-detection-dataset", {2: HELM, 1: NO_HELM}, frozenset({3}), "valid"),
    YoloSource("aneesarom/rider-with-helmet-without-helmet-number-plate", {0: HELM, 1: NO_HELM}),
)
LOW_RES_WIDTH = 640

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
RUNS_DIR = ROOT / "runs"

IMAGE_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".bmp", ".webp"})
SPLITS = ("train", "val", "test")
