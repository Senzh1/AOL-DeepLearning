import cv2
import numpy as np

from ml.config import NO_HELM
from ml.violation import Box, Detection, FrameStatus

HELM_COLOR = (80, 175, 60)
NO_HELM_COLOR = (40, 40, 225)
OTHER_COLOR = (150, 150, 150)
MOTOR_COLOR = (200, 160, 40)
LEVEL_COLORS = {"aman": (80, 160, 60), "waspada": (0, 170, 240), "pelanggaran": (40, 40, 220)}
FONT = cv2.FONT_HERSHEY_SIMPLEX


def _label(image: np.ndarray, text: str, x: int, y: int, color: tuple[int, int, int], scale: float) -> None:
    (w, h), base = cv2.getTextSize(text, FONT, scale, 1)
    top = max(0, y - h - base - 4)
    cv2.rectangle(image, (x, top), (x + w + 6, top + h + base + 4), color, -1)
    cv2.putText(image, text, (x + 3, top + h + 2), FONT, scale, (255, 255, 255), 1, cv2.LINE_AA)


def scale_for(image: np.ndarray) -> tuple[float, int]:
    side = min(image.shape[:2])
    return max(0.4, side / 1200), max(1, round(side / 400))


def draw_detections(image: np.ndarray, detections: list[Detection], riders: list[bool], motorcycles: list[Box]) -> None:
    scale, thickness = scale_for(image)
    for box in motorcycles:
        x1, y1, x2, y2 = (int(round(v)) for v in box)
        cv2.rectangle(image, (x1, y1), (x2, y2), MOTOR_COLOR, 1)
    for d, rider in zip(detections, riders):
        if not rider:
            color, text = OTHER_COLOR, "bukan pengendara"
        elif d.cls == NO_HELM:
            color, text = NO_HELM_COLOR, f"tanpa helm {d.conf:.2f}"
        else:
            color, text = HELM_COLOR, f"helm {d.conf:.2f}"
        x1, y1, x2, y2 = (int(round(v)) for v in d.box)
        cv2.rectangle(image, (x1, y1), (x2, y2), color, thickness + 1)
        _label(image, text, x1, y1, color, scale)


def draw_banner(image: np.ndarray, title: str, status: FrameStatus) -> None:
    color = LEVEL_COLORS[status.level]
    height = 30
    overlay = image.copy()
    cv2.rectangle(overlay, (0, 0), (image.shape[1], height), color, -1)
    cv2.addWeighted(overlay, 0.75, image, 0.25, 0, image)
    text = (
        f"{status.level.upper()}  pengendara {status.riders}  helm {status.helm}"
        f"  tanpa helm {status.no_helm}  pelanggaran {status.total}  {title}"
    )
    cv2.putText(image, text, (8, 21), FONT, 0.55, (255, 255, 255), 1, cv2.LINE_AA)


def annotate(
    frame: np.ndarray,
    detections: list[Detection],
    riders: list[bool],
    motorcycles: list[Box],
    status: FrameStatus,
    title: str,
) -> np.ndarray:
    image = frame.copy()
    draw_detections(image, detections, riders, motorcycles)
    draw_banner(image, title, status)
    return image


def encode_jpeg(image: np.ndarray, quality: int = 80) -> bytes:
    ok, buf = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        raise ValueError("could not encode frame")
    return buf.tobytes()
