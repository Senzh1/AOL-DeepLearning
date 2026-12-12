import cv2
import numpy as np

from ml.alarm import AlarmStatus, Detection
from ml.config import CLASSES

BOX_COLORS = {"smoke": (160, 160, 160), "fire": (0, 69, 255)}
LEVEL_COLORS = {"aman": (80, 160, 60), "waspada": (0, 170, 240), "alarm": (40, 40, 220)}
FONT = cv2.FONT_HERSHEY_SIMPLEX


def _label(image: np.ndarray, text: str, x: int, y: int, color: tuple[int, int, int]) -> None:
    (w, h), base = cv2.getTextSize(text, FONT, 0.5, 1)
    top = max(0, y - h - base - 4)
    cv2.rectangle(image, (x, top), (x + w + 6, top + h + base + 4), color, -1)
    cv2.putText(image, text, (x + 3, top + h + 2), FONT, 0.5, (255, 255, 255), 1, cv2.LINE_AA)


def draw_detections(image: np.ndarray, detections: list[Detection]) -> None:
    for d in detections:
        name = CLASSES[d.cls]
        color = BOX_COLORS[name]
        x1, y1, x2, y2 = (int(round(v)) for v in d.box)
        cv2.rectangle(image, (x1, y1), (x2, y2), color, 2)
        _label(image, f"{name} {d.conf:.2f}", x1, y1, color)


def draw_banner(image: np.ndarray, title: str, status: AlarmStatus, window: int) -> None:
    color = LEVEL_COLORS[status.level]
    height = 30
    overlay = image.copy()
    cv2.rectangle(overlay, (0, 0), (image.shape[1], height), color, -1)
    cv2.addWeighted(overlay, 0.75, image, 0.25, 0, image)
    hits = "  ".join(f"{name} {status.hits.get(name, 0)}/{window}" for name in CLASSES)
    text = f"{status.level.upper()}  {hits}  {title}"
    cv2.putText(image, text, (8, 21), FONT, 0.55, (255, 255, 255), 1, cv2.LINE_AA)


def annotate(
    frame: np.ndarray, detections: list[Detection], status: AlarmStatus, title: str, window: int
) -> np.ndarray:
    image = frame.copy()
    draw_detections(image, detections)
    draw_banner(image, title, status, window)
    return image


def encode_jpeg(image: np.ndarray, quality: int = 80) -> bytes:
    ok, buf = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        raise ValueError("could not encode frame")
    return buf.tobytes()
