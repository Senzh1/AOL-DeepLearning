"""Mapping from each raw dataset's folder layout to our 6 classes.

Our classes: organik, plastik, kertas (paper + cardboard), logam, kaca, b3.
A class mapped to None is known but out of scope (e.g. clothes, generic trash).
See docs/dataset-research.md for the reasoning behind each mapping.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import PurePosixPath
from types import MappingProxyType

CLASSES = ("organik", "plastik", "kertas", "logam", "kaca", "b3")
CATEGORY = MappingProxyType(
    {
        "organik": "Organik",
        "plastik": "Anorganik",
        "kertas": "Anorganik",
        "logam": "Anorganik",
        "kaca": "Anorganik",
        "b3": "B3",
    }
)
IMAGE_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png"})
_NEXTECH_PREFIX = re.compile(r"^([a-z]+(?:[-_][a-z]+)*)")


@dataclass(frozen=True)
class SourceSpec:
    folder: str  # folder name under ml/data/raw/
    license: str
    original_class: Callable[[PurePosixPath], str | None]  # None = skip file
    class_map: MappingProxyType


def _folder_class(prefix: tuple[str, ...]) -> Callable[[PurePosixPath], str | None]:
    """Class is the folder directly under `prefix`, e.g. original/<class>/img.jpg."""

    def extract(rel: PurePosixPath) -> str | None:
        parts = rel.parts
        if len(parts) != len(prefix) + 2 or parts[: len(prefix)] != prefix:
            return None
        return parts[len(prefix)]

    return extract


def _nextech_class(rel: PurePosixPath) -> str | None:
    """NexTech14 groups only 3 folders; the sub-class is in the file name.

    Files containing `_aug` are the authors' augmented copies and are skipped
    (near-duplicates of the originals -> train/test leakage).
    """
    parts = rel.parts
    if len(parts) != 4 or parts[0] != "NexTech14_Waste_Dataset" or "_aug" in rel.name:
        return None
    match = _NEXTECH_PREFIX.match(rel.stem.lower())
    return match.group(1) if match else None


SOURCES = MappingProxyType(
    {
        "trashnet": SourceSpec(
            folder="trashnet",
            license="MIT",
            original_class=_folder_class(("dataset-resized",)),
            class_map=MappingProxyType(
                {
                    "cardboard": "kertas",
                    "paper": "kertas",
                    "glass": "kaca",
                    "metal": "logam",
                    "plastic": "plastik",
                    "trash": None,
                }
            ),
        ),
        "gd_v2": SourceSpec(
            folder="gd_v2",
            license="MIT",
            original_class=_folder_class(("original",)),
            class_map=MappingProxyType(
                {
                    "battery": "b3",
                    "biological": "organik",
                    "cardboard": "kertas",
                    "paper": "kertas",
                    "glass": "kaca",
                    "metal": "logam",
                    "plastic": "plastik",
                    "clothes": None,
                    "shoes": None,
                    "trash": None,
                }
            ),
        ),
        "realwaste": SourceSpec(
            folder="realwaste",
            license="CC BY-NC-SA 4.0 (assumed, UCI says CC BY 4.0)",
            original_class=_folder_class(("realwaste-main", "RealWaste")),
            class_map=MappingProxyType(
                {
                    "Cardboard": "kertas",
                    "Paper": "kertas",
                    "Food Organics": "organik",
                    "Vegetation": "organik",
                    "Glass": "kaca",
                    "Metal": "logam",
                    "Plastic": "plastik",
                    "Miscellaneous Trash": None,
                    "Textile Trash": None,
                }
            ),
        ),
        "nextech14": SourceSpec(
            folder="nextech14",
            license="CC BY-NC 4.0",
            original_class=_nextech_class,
            class_map=MappingProxyType(
                {
                    "battery": "b3",
                    "e-waste": "b3",
                    "food-waste": "organik",
                    "garden-waste": "organik",
                    "other-organic": "organik",
                    "glass": "kaca",
                    "metal": "logam",
                    "paper": "kertas",
                    "plastic": "plastik",
                    "textile_fabric": None,
                    "trash": None,
                }
            ),
        ),
        "hf_4w4kt": SourceSpec(
            folder="hf_4w4kt",
            license="unknown (no license tag on HF)",
            original_class=_folder_class(()),
            class_map=MappingProxyType({"e_waste": "b3", "light_bulbs": "b3"}),
        ),
    }
)
# Order = dedup priority: when duplicates are found, the earliest source is kept.
# Clearest licenses first, unknown license last.
SOURCE_PRIORITY = ("trashnet", "gd_v2", "realwaste", "nextech14", "hf_4w4kt")


def map_label(source: str, rel_path: PurePosixPath) -> tuple[str, str | None] | None:
    """Return (original_class, our_class) for a file, or None to skip the file.

    `rel_path` is relative to the source folder. our_class is None when the
    original class is out of scope. Raises KeyError for an unknown source.
    """
    spec = SOURCES[source]
    if rel_path.suffix.lower() not in IMAGE_EXTENSIONS or rel_path.name.startswith("."):
        return None
    original = spec.original_class(rel_path)
    if original is None:
        return None
    return original, spec.class_map.get(original)
