from collections import deque
from dataclasses import dataclass, field

from ml.config import HELM, NO_HELM

Box = tuple[float, float, float, float]


@dataclass(frozen=True)
class Detection:
    cls: int
    conf: float
    box: Box

    @property
    def width(self) -> float:
        return max(0.0, self.box[2] - self.box[0])

    @property
    def height(self) -> float:
        return max(0.0, self.box[3] - self.box[1])

    @property
    def center(self) -> tuple[float, float]:
        return (self.box[0] + self.box[2]) / 2, (self.box[1] + self.box[3]) / 2


@dataclass(frozen=True)
class ViolationConfig:
    conf: float = 0.25
    window: int = 6
    min_hits: int = 3
    max_missed: int = 4
    max_jump: float = 3.0


@dataclass
class Track:
    id: int
    box: Box
    history: deque
    missed: int = 0
    confirmed: bool = False
    best_conf: float = 0.0
    best_box: Box | None = None

    @property
    def hits(self) -> int:
        return sum(1 for v in self.history if v)


@dataclass(frozen=True)
class Violation:
    track_id: int
    conf: float
    box: Box


@dataclass
class FrameStatus:
    level: str
    riders: int
    helm: int
    no_helm: int
    total: int
    violations: list[Violation] = field(default_factory=list)


def iou(a: Box, b: Box) -> float:
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    if inter <= 0:
        return 0.0
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def center_distance(a: Box, b: Box) -> float:
    ax, ay = (a[0] + a[2]) / 2, (a[1] + a[3]) / 2
    bx, by = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    return ((ax - bx) ** 2 + (ay - by) ** 2) ** 0.5


def match_score(track_box: Box, box: Box, max_jump: float) -> float | None:
    overlap = iou(track_box, box)
    if overlap > 0:
        return 1.0 + overlap
    size = max(track_box[2] - track_box[0], track_box[3] - track_box[1], box[2] - box[0], box[3] - box[1], 1.0)
    distance = center_distance(track_box, box) / size
    if distance > max_jump:
        return None
    return 1.0 - distance / (max_jump + 1.0)


def is_rider(head: Box, motorcycle: Box) -> bool:
    mx1, my1, mx2, my2 = motorcycle
    width, height = mx2 - mx1, my2 - my1
    if width <= 0 or height <= 0:
        return False
    cx, cy = (head[0] + head[2]) / 2, (head[1] + head[3]) / 2
    inside_x = mx1 - 0.3 * width <= cx <= mx2 + 0.3 * width
    inside_y = my1 - 1.3 * height <= cy <= my1 + 0.6 * height
    return inside_x and inside_y and (head[3] - head[1]) <= 1.2 * height


def rider_flags(detections: list[Detection], motorcycles: list[Box]) -> list[bool]:
    return [any(is_rider(d.box, m) for m in motorcycles) for d in detections]


def evidence_box(
    head: Box, width: int, height: int, min_width: int = 220, min_height: int = 300
) -> tuple[int, int, int, int]:
    x1, y1, x2, y2 = head
    w, h = max(x2 - x1, 1.0), max(y2 - y1, 1.0)
    crop_w = min(width, max(5.0 * w, min_width))
    crop_h = min(height, max(8.0 * h, min_height))
    cx = (x1 + x2) / 2
    left = min(max(0.0, cx - crop_w / 2), width - crop_w)
    top = min(max(0.0, y1 - 1.5 * h), height - crop_h)
    left, top = int(max(0.0, left)), int(max(0.0, top))
    right, bottom = int(min(width, left + crop_w)), int(min(height, top + crop_h))
    if right - left < 2 or bottom - top < 2:
        return 0, 0, width, height
    return left, top, right, bottom


class ViolationTracker:
    def __init__(self, config: ViolationConfig = ViolationConfig()):
        if not 0 < config.min_hits <= config.window:
            raise ValueError("min_hits must be between 1 and window")
        self.config = config
        self.tracks: list[Track] = []
        self.next_id = 1
        self.total = 0

    def reset(self) -> None:
        self.tracks = []
        self.next_id = 1
        self.total = 0

    def _associate(self, detections: list[Detection]) -> dict[int, int]:
        pairs = []
        for ti, track in enumerate(self.tracks):
            for di, det in enumerate(detections):
                score = match_score(track.box, det.box, self.config.max_jump)
                if score is not None:
                    pairs.append((score, ti, di))
        pairs.sort(reverse=True)
        assigned: dict[int, int] = {}
        used = set()
        for _, ti, di in pairs:
            if ti in assigned or di in used:
                continue
            assigned[ti] = di
            used.add(di)
        return assigned

    def update(self, detections: list[Detection]) -> FrameStatus:
        heads = [d for d in detections if d.conf >= self.config.conf and d.cls in (HELM, NO_HELM)]
        assigned = self._associate(heads)
        matched = set(assigned.values())
        for ti, track in enumerate(self.tracks):
            di = assigned.get(ti)
            if di is None:
                track.missed += 1
                continue
            self._observe(track, heads[di])
        for di, det in enumerate(heads):
            if di not in matched:
                track = Track(self.next_id, det.box, deque(maxlen=self.config.window))
                self.next_id += 1
                self._observe(track, det)
                self.tracks.append(track)
        self.tracks = [t for t in self.tracks if t.missed <= self.config.max_missed]
        violations = []
        for track in self.tracks:
            if not track.confirmed and track.missed == 0 and track.hits >= self.config.min_hits:
                track.confirmed = True
                self.total += 1
                violations.append(Violation(track.id, track.best_conf, track.best_box or track.box))
        visible = [t for t in self.tracks if t.missed == 0]
        no_helm = sum(1 for d in heads if d.cls == NO_HELM)
        if any(t.confirmed for t in visible):
            level = "pelanggaran"
        elif any(t.hits for t in visible):
            level = "waspada"
        else:
            level = "aman"
        return FrameStatus(level, len(visible), len(heads) - no_helm, no_helm, self.total, violations)

    @staticmethod
    def _observe(track: Track, det: Detection) -> None:
        track.box = det.box
        track.missed = 0
        bad = det.cls == NO_HELM
        track.history.append(bad)
        if bad and det.conf >= track.best_conf:
            track.best_conf = det.conf
            track.best_box = det.box
