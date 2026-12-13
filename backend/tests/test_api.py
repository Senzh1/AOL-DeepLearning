import time
from pathlib import Path

import cv2
import numpy as np
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.settings import Settings, SettingsError, load_settings

from .conftest import FakeDetector, FakeVehicles, write_video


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
    assert res.json() == {"status": "ok", "model_loaded": True, "model": "fake", "rider_filter": False}


def test_health_with_rider_filter(rider_client):
    assert rider_client.get("/health").json()["rider_filter"] is True


def test_health_without_model(bare_client):
    res = bare_client.get("/health")
    assert res.json() == {"status": "ok", "model_loaded": False, "model": None, "rider_filter": False}


def test_detect_without_model_is_503(bare_client):
    res = bare_client.post("/detect", files={"image": ("a.jpg", jpeg_bytes(), "image/jpeg")})
    assert res.status_code == 503
    assert isinstance(res.json()["detail"], str)


def test_camera_crud(client, video: Path):
    assert client.get("/cameras").json() == []
    res = client.post("/cameras", json={"name": "Simpang Lima", "source": str(video)})
    assert res.status_code == 201
    camera = res.json()
    assert set(camera) == {
        "id", "name", "source", "running", "level", "counts", "total_violations", "fps", "last_frame_at"
    }
    assert camera["name"] == "Simpang Lima"
    assert camera["counts"] == {"riders": 0, "helm": 0, "no_helm": 0}
    assert camera["total_violations"] == 0
    assert camera["level"] in ("aman", "waspada", "pelanggaran")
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
    camera = client.post("/cameras", json={"name": "Perempatan", "source": str(video)}).json()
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
    assert body["detections"][0] == {
        "cls": 1, "name": "no_helm", "conf": 0.9, "box": [40.0, 20.0, 60.0, 40.0], "rider": True
    }
    assert body["detections"][1]["name"] == "helm"
    assert body["motorcycles"] == []
    assert body["summary"] == {"helm": 1, "no_helm": 1, "violations": 1}


def test_detect_with_rider_filter(rider_client):
    body = rider_client.post("/detect", files={"image": ("a.jpg", jpeg_bytes(160, 120), "image/jpeg")}).json()
    assert [d["rider"] for d in body["detections"]] == [True, False]
    assert body["motorcycles"] == [[30.0, 40.0, 75.0, 90.0]]
    assert body["summary"] == {"helm": 1, "no_helm": 1, "violations": 1}


def test_detect_bad_and_large_image(client):
    bad = client.post("/detect", files={"image": ("a.jpg", b"not an image", "image/jpeg")})
    assert bad.status_code == 400
    big = client.post("/detect", files={"image": ("a.jpg", b"\0" * (10 * 1024 * 1024 + 10), "image/jpeg")})
    assert big.status_code == 413
    missing = client.post("/detect")
    assert missing.status_code == 422


def test_violation_recorded_and_verified(client, video: Path):
    camera = client.post("/cameras", json={"name": "Jl. Sudirman", "source": str(video)}).json()
    page = wait_for(lambda: (p := client.get("/violations").json())["total"] and p)
    item = page["items"][0]
    assert set(item) == {
        "id", "camera_id", "camera_name", "track_id", "conf", "created_at", "status", "plate", "note",
        "snapshot_url", "evidence_url",
    }
    assert item["camera_id"] == camera["id"]
    assert item["camera_name"] == "Jl. Sudirman"
    assert item["status"] == "baru"
    assert item["plate"] is None
    assert item["conf"] == 0.9
    for key in ("snapshot_url", "evidence_url"):
        image = client.get(item[key])
        assert image.status_code == 200
        assert image.content[:2] == b"\xff\xd8"
    updated = client.patch(f"/violations/{item['id']}", json={"status": "valid", "plate": " b 1234  xyz "})
    assert updated.status_code == 200
    assert updated.json()["status"] == "valid"
    assert updated.json()["plate"] == "B 1234 XYZ"
    noted = client.patch(f"/violations/{item['id']}", json={"note": "  helm dipegang  "}).json()
    assert noted["plate"] == "B 1234 XYZ" and noted["note"] == "helm dipegang"
    assert client.get(f"/violations/{item['id']}").json()["status"] == "valid"
    assert client.get("/violations", params={"q": "1234"}).json()["total"] == 1
    assert client.get("/violations", params={"q": "zzz%"}).json()["total"] == 0
    assert client.get("/violations", params={"status": "valid"}).json()["total"] == 1
    assert client.get("/violations", params={"camera_id": "other"}).json() == {"items": [], "total": 0}
    assert client.get("/violations", params={"limit": 0}).status_code == 422
    assert client.get("/violations", params={"status": "salah"}).status_code == 422
    assert client.patch(f"/violations/{item['id']}", json={"status": "salah"}).status_code == 422
    assert client.patch("/violations/99999", json={"status": "valid"}).status_code == 404
    assert client.get("/violations/99999").status_code == 404
    level = wait_for(lambda: client.get("/cameras").json()[0]["level"] == "pelanggaran")
    assert level


def test_one_violation_per_rider(client, video: Path):
    client.post("/cameras", json={"name": "Satu", "source": str(video)})
    wait_for(lambda: client.get("/violations").json()["total"])
    time.sleep(1.0)
    assert client.get("/violations").json()["total"] == 1
    assert client.get("/cameras").json()[0]["total_violations"] == 1


def test_stats(client, video: Path):
    client.post("/cameras", json={"name": "Statistik", "source": str(video)})
    wait_for(lambda: client.get("/violations").json()["total"])
    stats = client.get("/stats").json()
    assert stats["total"] == 1
    assert stats["today"] == 1
    assert stats["by_status"] == {"baru": 1, "valid": 0, "ditolak": 0}
    assert stats["by_camera"][0]["camera_name"] == "Statistik"
    assert len(stats["by_hour"]) == 24
    assert sum(h["count"] for h in stats["by_hour"]) == 1


def test_no_violation_for_pedestrian(settings: Settings, video: Path):
    with TestClient(create_app(settings, detector=FakeDetector(), vehicles=FakeVehicles([]))) as c:
        camera = c.post("/cameras", json={"name": "Trotoar", "source": str(video)}).json()
        wait_for(lambda: c.get("/cameras").json()[0]["fps"] > 0)
        time.sleep(0.5)
        assert c.get("/violations").json()["total"] == 0
        assert c.get("/cameras").json()[0]["id"] == camera["id"]


def test_snapshot_traversal_rejected(client):
    for name in ("..%5C..%5Cpytest.ini", "..%2F..%2Fpytest.ini", "x.jpg", "evil.txt", "%2E%2E"):
        res = client.get(f"/snapshots/{name}")
        assert res.status_code == 404
        assert "detail" in res.json()


def test_websocket_receives_status_and_violation(client, video: Path):
    with client.websocket_connect("/ws") as ws:
        camera = client.post("/cameras", json={"name": "Bundaran", "source": str(video)}).json()
        seen: dict[str, dict] = {}
        deadline = time.monotonic() + 10
        while len(seen) < 2 and time.monotonic() < deadline:
            message = ws.receive_json()
            seen.setdefault(message["type"], message)
    status = seen["status"]
    assert status["camera_id"] == camera["id"]
    assert status["level"] in ("aman", "waspada", "pelanggaran")
    assert set(status["counts"]) == {"riders", "helm", "no_helm"}
    assert "total_violations" in status
    assert isinstance(status["detections"], list)
    assert "ts" in status
    assert seen["violation"]["violation"]["camera_id"] == camera["id"]


def test_samples_registered_on_startup(settings: Settings):
    settings.samples_dir.mkdir(parents=True)
    write_video(settings.samples_dir / "Simpang Tugu.avi")
    (settings.samples_dir / "notes.txt").write_text("x")
    with TestClient(create_app(settings, detector=FakeDetector([]))) as client:
        cameras = client.get("/cameras").json()
    assert [c["id"] for c in cameras] == ["sample-simpang-tugu"]
    assert cameras[0]["name"] == "Simpang Tugu"


def test_settings_validation():
    settings = load_settings({"CONF": "0.5", "CORS_ORIGIN": "http://a.test, https://b.test", "TARGET_FPS": "2"})
    assert settings.conf == 0.5
    assert settings.cors_origins == ["http://a.test", "https://b.test"]
    assert settings.rider_filter is True
    assert load_settings({"RIDER_FILTER": "0"}).rider_filter is False
    for env in ({"CONF": "abc"}, {"TRACK_MIN_HITS": "20"}, {"RIDER_FILTER": "mungkin"}, {"IMGSZ": "100"}, {"TARGET_FPS": "0"}):
        try:
            load_settings(env)
        except SettingsError:
            continue
        raise AssertionError(f"accepted {env}")


def test_cors_header(client):
    res = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5173"
