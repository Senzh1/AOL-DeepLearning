from typing import Literal

from pydantic import BaseModel, Field, field_validator

Level = Literal["aman", "waspada", "pelanggaran"]
ClassName = Literal["helm", "no_helm"]
Status = Literal["baru", "valid", "ditolak"]


class Health(BaseModel):
    status: Literal["ok"]
    model_loaded: bool
    model: str | None
    rider_filter: bool


class Counts(BaseModel):
    riders: int
    helm: int
    no_helm: int


class Camera(BaseModel):
    id: str
    name: str
    source: str
    running: bool
    level: Level
    counts: Counts
    total_violations: int
    fps: float
    last_frame_at: str | None


class CameraCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    source: str = Field(min_length=1, max_length=1000)

    @field_validator("name", "source")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class DetectionOut(BaseModel):
    cls: int
    name: ClassName
    conf: float
    box: list[float]
    rider: bool


class DetectSummary(BaseModel):
    helm: int
    no_helm: int
    violations: int


class DetectResult(BaseModel):
    width: int
    height: int
    ms: float
    detections: list[DetectionOut]
    motorcycles: list[list[float]]
    summary: DetectSummary


class ViolationOut(BaseModel):
    id: int
    camera_id: str
    camera_name: str
    track_id: int
    conf: float
    created_at: str
    status: Status
    plate: str | None
    note: str | None
    snapshot_url: str
    evidence_url: str


class ViolationPage(BaseModel):
    items: list[ViolationOut]
    total: int


class ViolationUpdate(BaseModel):
    status: Status | None = None
    plate: str | None = Field(default=None, max_length=20)
    note: str | None = Field(default=None, max_length=500)

    @field_validator("plate")
    @classmethod
    def clean_plate(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = " ".join(value.upper().split())
        return value or None

    @field_validator("note")
    @classmethod
    def clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class CameraCount(BaseModel):
    camera_id: str
    camera_name: str
    count: int


class HourCount(BaseModel):
    hour: int
    count: int


class StatusCount(BaseModel):
    baru: int
    valid: int
    ditolak: int


class Stats(BaseModel):
    total: int
    today: int
    by_status: StatusCount
    by_camera: list[CameraCount]
    by_hour: list[HourCount]
