import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path


class SettingsError(ValueError):
    pass


TRUE_VALUES = frozenset({"1", "true", "yes", "on"})
FALSE_VALUES = frozenset({"0", "false", "no", "off"})


@dataclass(frozen=True)
class Settings:
    model_path: str = "models/best.onnx"
    conf: float = 0.25
    imgsz: int = 1280
    track_window: int = 6
    track_min_hits: int = 3
    track_max_missed: int = 4
    target_fps: float = 2.0
    rider_filter: bool = False
    rider_model: str = "yolo11n.pt"
    rider_conf: float = 0.25
    data_dir: Path = Path("backend_data")
    cors_origin: str = "http://localhost:5173,http://localhost:3000"
    samples_dir: Path = Path("samples")

    def __post_init__(self) -> None:
        if not 0.0 < self.conf < 1.0:
            raise SettingsError("CONF must be between 0 and 1")
        if not 0.0 < self.rider_conf < 1.0:
            raise SettingsError("RIDER_CONF must be between 0 and 1")
        if self.imgsz < 32 or self.imgsz % 32:
            raise SettingsError("IMGSZ must be a multiple of 32, at least 32")
        if self.track_window < 1:
            raise SettingsError("TRACK_WINDOW must be at least 1")
        if not 1 <= self.track_min_hits <= self.track_window:
            raise SettingsError("TRACK_MIN_HITS must be between 1 and TRACK_WINDOW")
        if self.track_max_missed < 0:
            raise SettingsError("TRACK_MAX_MISSED must not be negative")
        if not 0.0 < self.target_fps <= 60.0:
            raise SettingsError("TARGET_FPS must be between 0 and 60")

    @property
    def snapshots_dir(self) -> Path:
        return self.data_dir / "snapshots"

    @property
    def db_path(self) -> Path:
        return self.data_dir / "violations.db"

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


def _flag(env: Mapping[str, str], key: str, default: bool) -> bool:
    raw = (env.get(key) or "").strip().lower()
    if not raw:
        return default
    if raw in TRUE_VALUES:
        return True
    if raw in FALSE_VALUES:
        return False
    raise SettingsError(f"{key} must be true or false, got {raw!r}")


def load_settings(env: Mapping[str, str] | None = None) -> Settings:
    env = os.environ if env is None else env
    return Settings(
        model_path=env.get("MODEL_PATH") or Settings.model_path,
        conf=_number(env, "CONF", Settings.conf, float),
        imgsz=_number(env, "IMGSZ", Settings.imgsz, int),
        track_window=_number(env, "TRACK_WINDOW", Settings.track_window, int),
        track_min_hits=_number(env, "TRACK_MIN_HITS", Settings.track_min_hits, int),
        track_max_missed=_number(env, "TRACK_MAX_MISSED", Settings.track_max_missed, int),
        target_fps=_number(env, "TARGET_FPS", Settings.target_fps, float),
        rider_filter=_flag(env, "RIDER_FILTER", Settings.rider_filter),
        rider_model=env.get("RIDER_MODEL") or Settings.rider_model,
        rider_conf=_number(env, "RIDER_CONF", Settings.rider_conf, float),
        data_dir=Path(env.get("DATA_DIR") or "backend_data"),
        cors_origin=env.get("CORS_ORIGIN") or Settings.cors_origin,
        samples_dir=Path(env.get("SAMPLES_DIR") or "samples"),
    )
