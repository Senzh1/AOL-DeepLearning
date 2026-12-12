from collections import deque
from dataclasses import dataclass, field

from ml.config import CLASSES


@dataclass(frozen=True)
class Detection:
    cls: int
    conf: float
    box: tuple[float, float, float, float]

    @property
    def area(self) -> float:
        x1, y1, x2, y2 = self.box
        return max(0.0, x2 - x1) * max(0.0, y2 - y1)


@dataclass(frozen=True)
class AlarmConfig:
    conf: float = 0.35
    window: int = 10
    min_hits: int = 6
    cooldown_s: float = 30.0


@dataclass
class AlarmStatus:
    level: str
    hits: dict[str, int]
    triggered: list[str] = field(default_factory=list)


class TemporalAlarm:
    def __init__(self, config: AlarmConfig = AlarmConfig()):
        if not 0 < config.min_hits <= config.window:
            raise ValueError("min_hits must be between 1 and window")
        self.config = config
        self.history = {name: deque(maxlen=config.window) for name in CLASSES}
        self.last_alarm = {name: None for name in CLASSES}

    def reset(self) -> None:
        for name in CLASSES:
            self.history[name].clear()
            self.last_alarm[name] = None

    def update(self, detections: list[Detection], t: float) -> AlarmStatus:
        present = {d.cls for d in detections if d.conf >= self.config.conf}
        triggered = []
        for i, name in enumerate(CLASSES):
            self.history[name].append(i in present)
            hits = sum(self.history[name])
            last = self.last_alarm[name]
            cooled = last is None or t - last >= self.config.cooldown_s
            if hits >= self.config.min_hits and cooled:
                self.last_alarm[name] = t
                triggered.append(name)
        hits = {name: sum(self.history[name]) for name in CLASSES}
        if any(h >= self.config.min_hits for h in hits.values()):
            level = "alarm"
        elif any(hits.values()):
            level = "waspada"
        else:
            level = "aman"
        return AlarmStatus(level=level, hits=hits, triggered=triggered)
