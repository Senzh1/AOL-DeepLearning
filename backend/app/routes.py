import asyncio
from collections.abc import AsyncIterator
from datetime import timedelta
from typing import Literal

import anyio
import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Query, Request, Response, UploadFile, WebSocket
from fastapi.responses import FileResponse, StreamingResponse
from starlette.websockets import WebSocketDisconnect

from ml.config import NO_HELM

from .camera import CameraWorker
from .manager import CameraManager
from .schemas import Camera, CameraCreate, DetectResult, Health, Stats, ViolationOut, ViolationPage, ViolationUpdate
from .serialize import detection_dict, utc_now
from .violations import UNSET

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
BOUNDARY = "frame"

router = APIRouter()


def manager_of(request: Request) -> CameraManager:
    return request.app.state.manager


def camera_or_404(request: Request, camera_id: str) -> CameraWorker:
    worker = manager_of(request).get(camera_id)
    if worker is None:
        raise HTTPException(404, "camera not found")
    return worker


@router.get("/health", response_model=Health)
def health(request: Request) -> dict:
    detector = request.app.state.detector
    return {
        "status": "ok",
        "model_loaded": detector is not None,
        "model": detector.name if detector is not None else None,
        "rider_filter": bool(detector is not None and detector.rider_filter),
    }


@router.get("/cameras", response_model=list[Camera])
def list_cameras(request: Request) -> list[dict]:
    return [worker.to_dict() for worker in manager_of(request).all()]


@router.post("/cameras", response_model=Camera, status_code=201)
def create_camera(request: Request, body: CameraCreate) -> dict:
    try:
        worker = manager_of(request).add(body.name, body.source)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return worker.to_dict()


@router.delete("/cameras/{camera_id}", status_code=204)
def delete_camera(request: Request, camera_id: str) -> Response:
    if not manager_of(request).remove(camera_id):
        raise HTTPException(404, "camera not found")
    return Response(status_code=204)


async def mjpeg_frames(request: Request, worker: CameraWorker, interval: float) -> AsyncIterator[bytes]:
    manager = manager_of(request)
    last_seq = -1
    while manager.get(worker.id) is worker and not await request.is_disconnected():
        state = worker.snapshot()
        if state.jpeg is not None and state.seq != last_seq:
            last_seq = state.seq
            yield (
                f"--{BOUNDARY}\r\nContent-Type: image/jpeg\r\nContent-Length: {len(state.jpeg)}\r\n\r\n".encode()
                + state.jpeg
                + b"\r\n"
            )
        await asyncio.sleep(interval)


@router.get("/cameras/{camera_id}/stream")
def stream_camera(request: Request, camera_id: str) -> StreamingResponse:
    worker = camera_or_404(request, camera_id)
    interval = min(0.1, 0.5 / request.app.state.settings.target_fps)
    return StreamingResponse(
        mjpeg_frames(request, worker, interval),
        media_type=f"multipart/x-mixed-replace; boundary={BOUNDARY}",
        headers={"Cache-Control": "no-cache, no-store", "X-Accel-Buffering": "no"},
    )


@router.get("/cameras/{camera_id}/snapshot")
def camera_snapshot(request: Request, camera_id: str) -> Response:
    state = camera_or_404(request, camera_id).snapshot()
    if state.jpeg is None:
        raise HTTPException(404, "no frame yet")
    return Response(state.jpeg, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@router.post("/detect", response_model=DetectResult)
async def detect(request: Request, image: UploadFile = File(...)) -> dict:
    detector = request.app.state.detector
    if detector is None:
        raise HTTPException(503, "model not loaded")
    data = await image.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "image larger than 10 MB")
    frame = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR) if data else None
    if frame is None:
        raise HTTPException(400, "file is not a valid image")
    analysis = await asyncio.to_thread(detector.analyze, frame)
    height, width = frame.shape[:2]
    pairs = list(zip(analysis.detections, analysis.riders))
    no_helm = sum(1 for d, _ in pairs if d.cls == NO_HELM)
    return {
        "width": width,
        "height": height,
        "ms": round(analysis.ms, 2),
        "detections": [detection_dict(d, r) for d, r in pairs],
        "motorcycles": [[round(v, 1) for v in box] for box in analysis.motorcycles],
        "summary": {
            "helm": len(pairs) - no_helm,
            "no_helm": no_helm,
            "violations": sum(1 for d, r in pairs if r and d.cls == NO_HELM),
        },
    }


@router.get("/violations", response_model=ViolationPage)
def list_violations(
    request: Request,
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    camera_id: str | None = Query(None, max_length=100),
    status: Literal["baru", "valid", "ditolak"] | None = Query(None),
    q: str | None = Query(None, max_length=50),
) -> dict:
    items, total = request.app.state.store.search(limit, offset, camera_id or None, status, (q or "").strip() or None)
    return {"items": [item.to_dict() for item in items], "total": total}


@router.get("/violations/{violation_id}", response_model=ViolationOut)
def get_violation(request: Request, violation_id: int) -> dict:
    record = request.app.state.store.get(violation_id)
    if record is None:
        raise HTTPException(404, "violation not found")
    return record.to_dict()


@router.patch("/violations/{violation_id}", response_model=ViolationOut)
def update_violation(request: Request, violation_id: int, body: ViolationUpdate) -> dict:
    fields = body.model_fields_set
    changes = {
        "status": body.status if "status" in fields and body.status is not None else UNSET,
        "plate": body.plate if "plate" in fields else UNSET,
        "note": body.note if "note" in fields else UNSET,
    }
    record = request.app.state.store.update(violation_id, **changes)
    if record is None:
        raise HTTPException(404, "violation not found")
    return record.to_dict()


@router.get("/stats", response_model=Stats)
def stats(request: Request) -> dict:
    today = (utc_now() + timedelta(hours=7)).date().isoformat()
    return request.app.state.store.stats(today, 7)


@router.get("/snapshots/{filename}")
def get_snapshot(request: Request, filename: str) -> FileResponse:
    path = manager_of(request).snapshot_path(filename)
    if path is None:
        raise HTTPException(404, "snapshot not found")
    return FileResponse(path, media_type="image/jpeg")


@router.websocket("/ws")
async def websocket_feed(websocket: WebSocket) -> None:
    hub = websocket.app.state.hub
    await websocket.accept()
    queue = hub.subscribe()

    async def pump() -> None:
        while True:
            await websocket.send_json(await queue.get())

    try:
        async with anyio.create_task_group() as group:
            group.start_soon(pump)
            try:
                while True:
                    await websocket.receive_text()
            except WebSocketDisconnect:
                pass
            group.cancel_scope.cancel()
    finally:
        hub.unsubscribe(queue)
