from datetime import datetime, timezone

from ml.config import CLASSES
from ml.violation import Detection


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def iso(moment: datetime) -> str:
    return moment.isoformat(timespec="milliseconds")


def detection_dict(d: Detection, rider: bool = True) -> dict:
    return {
        "cls": d.cls,
        "name": CLASSES[d.cls],
        "conf": round(d.conf, 4),
        "box": [round(v, 1) for v in d.box],
        "rider": rider,
    }
