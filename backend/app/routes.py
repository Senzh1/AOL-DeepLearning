import asyncio
from collections.abc import AsyncIterator

import anyio
import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Query, Request, Response, UploadFile, WebSocket
from fastapi.responses import FileResponse, StreamingResponse
from starlette.websockets import WebSocketDisconnect

from .camera import CameraWorker
from .manager import CameraManager
from .schemas import Camera, CameraCreate, DetectResult, EventOut, Health
from .serialize import detection_dict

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
    detections, ms = await asyncio.to_thread(detector.predict, frame)
    height, width = frame.shape[:2]
    return {
        "width": width,
        "height": height,
        "ms": round(ms, 2),
        "detections": [detection_dict(d) for d in detections],
    }


@router.get("/events", response_model=list[EventOut])
def list_events(
    request: Request,
    limit: int = Query(50, ge=1, le=500),
    camera_id: str | None = Query(None, max_length=100),
) -> list[dict]:
    events = request.app.state.store.recent(limit, camera_id or None)
    return [event.to_dict() for event in events]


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
