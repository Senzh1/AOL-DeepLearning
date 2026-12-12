import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path


class SettingsError(ValueError):
    pass


@dataclass(frozen=True)
class Settings:
    model_path: str = "models/best.onnx"
    conf: float = 0.35
    imgsz: int = 640
    alarm_window: int = 10
    alarm_min_hits: int = 6
    alarm_cooldown_s: float = 30.0
    target_fps: float = 4.0
    data_dir: Path = Path("backend_data")
    cors_origin: str = "http://localhost:5173,http://localhost:3000"
    samples_dir: Path = Path("samples")

    def __post_init__(self) -> None:
        if not 0.0 < self.conf < 1.0:
            raise SettingsError("CONF must be between 0 and 1")
        if self.imgsz < 32 or self.imgsz % 32:
            raise SettingsError("IMGSZ must be a multiple of 32, at least 32")
        if self.alarm_window < 1:
            raise SettingsError("ALARM_WINDOW must be at least 1")
        if not 1 <= self.alarm_min_hits <= self.alarm_window:
            raise SettingsError("ALARM_MIN_HITS must be between 1 and ALARM_WINDOW")
        if self.alarm_cooldown_s < 0:
            raise SettingsError("ALARM_COOLDOWN_S must not be negative")
        if not 0.0 < self.target_fps <= 60.0:
            raise SettingsError("TARGET_FPS must be between 0 and 60")

    @property
    def snapshots_dir(self) -> Path:
        return self.data_dir / "snapshots"

    @property
    def db_path(self) -> Path:
        return self.data_dir / "events.db"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origin.split(",") if o.strip()]


def _number(env: Mapping[str, str], key: str, default: float, kind: type) -> float:
    raw = env.get(key)
    if raw is None or raw.strip() == "":
        return default
    try:
        return kind(raw)
    except ValueError as exc:
        raise SettingsError(f"{key} must be a {kind.__name__}, got {raw!r}") from exc


def load_settings(env: Mapping[str, str] | None = None) -> Settings:
    env = os.environ if env is None else env
    return Settings(
        model_path=env.get("MODEL_PATH") or Settings.model_path,
        conf=_number(env, "CONF", Settings.conf, float),
        imgsz=_number(env, "IMGSZ", Settings.imgsz, int),
        alarm_window=_number(env, "ALARM_WINDOW", Settings.alarm_window, int),
        alarm_min_hits=_number(env, "ALARM_MIN_HITS", Settings.alarm_min_hits, int),
        alarm_cooldown_s=_number(env, "ALARM_COOLDOWN_S", Settings.alarm_cooldown_s, float),
        target_fps=_number(env, "TARGET_FPS", Settings.target_fps, float),
        data_dir=Path(env.get("DATA_DIR") or "backend_data"),
        cors_origin=env.get("CORS_ORIGIN") or Settings.cors_origin,
        samples_dir=Path(env.get("SAMPLES_DIR") or "samples"),
    )
