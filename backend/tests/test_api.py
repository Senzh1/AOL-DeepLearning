import time
from pathlib import Path

import cv2
import numpy as np
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.settings import Settings, SettingsError, load_settings

from .conftest import FakeDetector, write_video


def wait_for(predicate, timeout: float = 10.0, step: float = 0.05):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = predicate()
        if value:
            return value
        time.sleep(step)
    raise AssertionError("condition not met in time")


def jpeg_bytes(width: int = 128, height: int = 96) -> bytes:
    image = np.zeros((height, width, 3), dtype=np.uint8)
    cv2.rectangle(image, (10, 10), (60, 60), (0, 128, 255), -1)
    ok, buf = cv2.imencode(".jpg", image)
    assert ok
    return buf.tobytes()


def test_health_with_detector(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "model_loaded": True, "model": "fake"}


def test_health_without_model(bare_client):
    res = bare_client.get("/health")
    assert res.json() == {"status": "ok", "model_loaded": False, "model": None}


def test_detect_without_model_is_503(bare_client):
    res = bare_client.post("/detect", files={"image": ("a.jpg", jpeg_bytes(), "image/jpeg")})
    assert res.status_code == 503
    assert isinstance(res.json()["detail"], str)


def test_camera_crud(client, video: Path):
    assert client.get("/cameras").json() == []
    res = client.post("/cameras", json={"name": "Gudang", "source": str(video)})
    assert res.status_code == 201
    camera = res.json()
    assert set(camera) == {"id", "name", "source", "running", "level", "hits", "fps", "last_frame_at"}
    assert camera["name"] == "Gudang"
    assert camera["hits"] == {"smoke": 0, "fire": 0}
    assert camera["level"] in ("aman", "waspada", "alarm")
    listed = client.get("/cameras").json()
    assert [c["id"] for c in listed] == [camera["id"]]
    assert client.delete(f"/cameras/{camera['id']}").status_code == 204
    assert client.get("/cameras").json() == []
    missing = client.delete(f"/cameras/{camera['id']}")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "camera not found"}


def test_create_camera_invalid(client):
    for body in ({"name": "x", "source": "Z:/tidak/ada.mp4"}, {"name": "  ", "source": "0"}, {"name": "x"}):
        res = client.post("/cameras", json=body)
        assert res.status_code == 422
        assert isinstance(res.json()["detail"], str)


def test_camera_snapshot_and_fps(client, video: Path):
    camera = client.post("/cameras", json={"name": "Lobi", "source": str(video)}).json()
    res = wait_for(lambda: (r := client.get(f"/cameras/{camera['id']}/snapshot")).status_code == 200 and r)
    assert res.headers["content-type"] == "image/jpeg"
    assert res.content[:2] == b"\xff\xd8"
    state = wait_for(lambda: (c := client.get("/cameras").json()[0])["fps"] > 0 and c)
    assert state["running"] is True
    assert state["last_frame_at"] is not None
    assert client.get("/cameras/unknown/snapshot").status_code == 404
    assert client.get("/cameras/unknown/stream").status_code == 404


def test_detect_image(client):
    res = client.post("/detect", files={"image": ("a.jpg", jpeg_bytes(128, 96), "image/jpeg")})
    assert res.status_code == 200
    body = res.json()
    assert body["width"] == 128 and body["height"] == 96
    assert body["ms"] >= 0
    assert body["detections"][0] == {"cls": 1, "name": "fire", "conf": 0.9, "box": [10.0, 12.0, 60.0, 70.0]}
    assert body["detections"][1]["name"] == "smoke"


def test_detect_bad_and_large_image(client):
    bad = client.post("/detect", files={"image": ("a.jpg", b"not an image", "image/jpeg")})
    assert bad.status_code == 400
    big = client.post("/detect", files={"image": ("a.jpg", b"\0" * (10 * 1024 * 1024 + 10), "image/jpeg")})
    assert big.status_code == 413
    missing = client.post("/detect")
    assert missing.status_code == 422


def test_events_after_alarm(client, video: Path):
    camera = client.post("/cameras", json={"name": "Dapur", "source": str(video)}).json()
    events = wait_for(lambda: client.get("/events").json())
    event = events[0]
    assert set(event) == {"id", "camera_id", "camera_name", "cls", "conf", "created_at", "snapshot_url"}
    assert event["camera_id"] == camera["id"]
    assert event["camera_name"] == "Dapur"
    assert event["cls"] == "fire"
    assert event["conf"] == 0.9
    assert event["snapshot_url"].startswith("/snapshots/")
    snap = client.get(event["snapshot_url"])
    assert snap.status_code == 200
    assert snap.content[:2] == b"\xff\xd8"
    assert client.get("/events", params={"camera_id": "other"}).json() == []
    assert client.get("/events", params={"camera_id": camera["id"], "limit": 1}).json()[0]["id"] == event["id"]
    assert client.get("/events", params={"limit": 0}).status_code == 422
    level = wait_for(lambda: client.get("/cameras").json()[0]["level"] == "alarm")
    assert level


def test_snapshot_traversal_rejected(client):
    for name in ("..%5C..%5Cpytest.ini", "..%2F..%2Fpytest.ini", "x.jpg", "evil.txt", "%2E%2E"):
        res = client.get(f"/snapshots/{name}")
        assert res.status_code == 404
        assert "detail" in res.json()


def test_websocket_receives_status_and_alarm(client, video: Path):
    with client.websocket_connect("/ws") as ws:
        camera = client.post("/cameras", json={"name": "Parkir", "source": str(video)}).json()
        seen: dict[str, dict] = {}
        deadline = time.monotonic() + 10
        while len(seen) < 2 and time.monotonic() < deadline:
            message = ws.receive_json()
            seen.setdefault(message["type"], message)
    status = seen["status"]
    assert status["camera_id"] == camera["id"]
    assert status["level"] in ("aman", "waspada", "alarm")
    assert set(status["hits"]) == {"smoke", "fire"}
    assert isinstance(status["detections"], list)
    assert "ts" in status
    assert seen["alarm"]["event"]["camera_id"] == camera["id"]


def test_samples_registered_on_startup(settings: Settings):
    settings.samples_dir.mkdir(parents=True)
    write_video(settings.samples_dir / "Kebakaran Gudang.avi")
    (settings.samples_dir / "notes.txt").write_text("x")
    with TestClient(create_app(settings, detector=FakeDetector([]))) as client:
        cameras = client.get("/cameras").json()
    assert [c["id"] for c in cameras] == ["sample-kebakaran-gudang"]
    assert cameras[0]["name"] == "Kebakaran Gudang"


def test_settings_validation():
    settings = load_settings({"CONF": "0.5", "CORS_ORIGIN": "http://a.test, https://b.test", "TARGET_FPS": "2"})
    assert settings.conf == 0.5
    assert settings.cors_origins == ["http://a.test", "https://b.test"]
    for env in ({"CONF": "abc"}, {"ALARM_MIN_HITS": "20"}, {"IMGSZ": "100"}, {"TARGET_FPS": "0"}):
        try:
            load_settings(env)
        except SettingsError:
            continue
        raise AssertionError(f"accepted {env}")


def test_cors_header(client):
    res = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5173"
