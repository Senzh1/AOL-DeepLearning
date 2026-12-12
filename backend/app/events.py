import sqlite3
import threading
from dataclasses import dataclass
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camera_id TEXT NOT NULL,
    camera_name TEXT NOT NULL,
    cls TEXT NOT NULL CHECK (cls IN ('smoke', 'fire')),
    conf REAL NOT NULL,
    created_at TEXT NOT NULL,
    snapshot TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_camera ON events (camera_id, id);
"""


@dataclass(frozen=True)
class Event:
    id: int
    camera_id: str
    camera_name: str
    cls: str
    conf: float
    created_at: str
    snapshot: str

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "camera_id": self.camera_id,
            "camera_name": self.camera_name,
            "cls": self.cls,
            "conf": round(self.conf, 4),
            "created_at": self.created_at,
            "snapshot_url": f"/snapshots/{self.snapshot}",
        }


class EventStore:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.executescript(SCHEMA)
        self.conn.commit()

    def add(
        self, camera_id: str, camera_name: str, cls: str, conf: float, created_at: str, snapshot: str
    ) -> Event:
        with self.lock:
            cur = self.conn.execute(
                "INSERT INTO events (camera_id, camera_name, cls, conf, created_at, snapshot)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (camera_id, camera_name, cls, conf, created_at, snapshot),
            )
            self.conn.commit()
            event_id = cur.lastrowid
        return Event(event_id, camera_id, camera_name, cls, conf, created_at, snapshot)

    def recent(self, limit: int, camera_id: str | None = None) -> list[Event]:
        query = "SELECT id, camera_id, camera_name, cls, conf, created_at, snapshot FROM events"
        params: tuple = ()
        if camera_id:
            query += " WHERE camera_id = ?"
            params = (camera_id,)
        query += " ORDER BY id DESC LIMIT ?"
        with self.lock:
            rows = self.conn.execute(query, params + (limit,)).fetchall()
        return [Event(*row) for row in rows]

    def close(self) -> None:
        with self.lock:
            self.conn.close()
