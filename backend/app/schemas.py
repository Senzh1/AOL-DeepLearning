from typing import Literal

from pydantic import BaseModel, Field, field_validator

Level = Literal["aman", "waspada", "alarm"]
ClassName = Literal["smoke", "fire"]


class Health(BaseModel):
    status: Literal["ok"]
    model_loaded: bool
    model: str | None


class Hits(BaseModel):
    smoke: int
    fire: int


class Camera(BaseModel):
    id: str
    name: str
    source: str
    running: bool
    level: Level
    hits: Hits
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


class DetectResult(BaseModel):
    width: int
    height: int
    ms: float
    detections: list[DetectionOut]


class EventOut(BaseModel):
    id: int
    camera_id: str
    camera_name: str
    cls: ClassName
    conf: float
    created_at: str
    snapshot_url: str
