import sqlite3
import threading
from dataclasses import dataclass
from pathlib import Path

STATUSES = ("baru", "valid", "ditolak")

SCHEMA = """
CREATE TABLE IF NOT EXISTS violations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camera_id TEXT NOT NULL,
    camera_name TEXT NOT NULL,
    track_id INTEGER NOT NULL,
    conf REAL NOT NULL,
    created_at TEXT NOT NULL,
    snapshot TEXT NOT NULL,
    evidence TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'valid', 'ditolak')),
    plate TEXT,
    note TEXT
);
CREATE INDEX IF NOT EXISTS idx_violations_camera ON violations (camera_id, id);
CREATE INDEX IF NOT EXISTS idx_violations_status ON violations (status, id);
CREATE INDEX IF NOT EXISTS idx_violations_created ON violations (created_at);
"""

COLUMNS = "id, camera_id, camera_name, track_id, conf, created_at, snapshot, evidence, status, plate, note"


@dataclass(frozen=True)
class ViolationRecord:
    id: int
    camera_id: str
    camera_name: str
    track_id: int
    conf: float
    created_at: str
    snapshot: str
    evidence: str
    status: str
    plate: str | None
    note: str | None

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "camera_id": self.camera_id,
            "camera_name": self.camera_name,
            "track_id": self.track_id,
            "conf": round(self.conf, 4),
            "created_at": self.created_at,
            "status": self.status,
            "plate": self.plate,
            "note": self.note,
            "snapshot_url": f"/snapshots/{self.snapshot}",
            "evidence_url": f"/snapshots/{self.evidence}",
        }


UNSET = object()


class ViolationStore:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.executescript(SCHEMA)
        self.conn.commit()

    def add(
        self,
        camera_id: str,
        camera_name: str,
        track_id: int,
        conf: float,
        created_at: str,
        snapshot: str,
        evidence: str,
    ) -> ViolationRecord:
        with self.lock:
            cur = self.conn.execute(
                "INSERT INTO violations (camera_id, camera_name, track_id, conf, created_at, snapshot, evidence)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (camera_id, camera_name, track_id, conf, created_at, snapshot, evidence),
            )
            self.conn.commit()
            row_id = cur.lastrowid
        return ViolationRecord(row_id, camera_id, camera_name, track_id, conf, created_at, snapshot, evidence, "baru", None, None)

    def get(self, violation_id: int) -> ViolationRecord | None:
        with self.lock:
            row = self.conn.execute(f"SELECT {COLUMNS} FROM violations WHERE id = ?", (violation_id,)).fetchone()
        return ViolationRecord(*row) if row else None

    @staticmethod
    def _where(camera_id: str | None, status: str | None, q: str | None) -> tuple[str, list]:
        clauses, params = [], []
        if camera_id:
            clauses.append("camera_id = ?")
            params.append(camera_id)
        if status:
            clauses.append("status = ?")
            params.append(status)
        if q:
            clauses.append("(plate LIKE ? ESCAPE '\\' OR camera_name LIKE ? ESCAPE '\\')")
            pattern = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
            params.extend([pattern, pattern])
        return (" WHERE " + " AND ".join(clauses)) if clauses else "", params

    def search(
        self,
        limit: int,
        offset: int = 0,
        camera_id: str | None = None,
        status: str | None = None,
        q: str | None = None,
    ) -> tuple[list[ViolationRecord], int]:
        where, params = self._where(camera_id, status, q)
        with self.lock:
            total = self.conn.execute(f"SELECT COUNT(*) FROM violations{where}", params).fetchone()[0]
            rows = self.conn.execute(
                f"SELECT {COLUMNS} FROM violations{where} ORDER BY id DESC LIMIT ? OFFSET ?",
                params + [limit, offset],
            ).fetchall()
        return [ViolationRecord(*row) for row in rows], total

    def update(self, violation_id: int, status=UNSET, plate=UNSET, note=UNSET) -> ViolationRecord | None:
        changes, params = [], []
        for column, value in (("status", status), ("plate", plate), ("note", note)):
            if value is not UNSET:
                changes.append(f"{column} = ?")
                params.append(value)
        with self.lock:
            if changes:
                cur = self.conn.execute(
                    f"UPDATE violations SET {', '.join(changes)} WHERE id = ?", params + [violation_id]
                )
                self.conn.commit()
                if cur.rowcount == 0:
                    return None
        return self.get(violation_id)

    def stats(self, today_prefix: str, utc_offset_hours: int = 7) -> dict:
        shift = f"{utc_offset_hours:+d} hours"
        with self.lock:
            total = self.conn.execute("SELECT COUNT(*) FROM violations").fetchone()[0]
            today = self.conn.execute(
                "SELECT COUNT(*) FROM violations WHERE date(created_at, ?) = ?", (shift, today_prefix)
            ).fetchone()[0]
            by_status = dict(self.conn.execute("SELECT status, COUNT(*) FROM violations GROUP BY status").fetchall())
            by_camera = self.conn.execute(
                "SELECT camera_id, MAX(camera_name), COUNT(*) FROM violations GROUP BY camera_id ORDER BY COUNT(*) DESC"
            ).fetchall()
            by_hour = dict(
                self.conn.execute(
                    "SELECT CAST(strftime('%H', created_at, ?) AS INTEGER), COUNT(*) FROM violations GROUP BY 1",
                    (shift,),
                ).fetchall()
            )
        return {
            "total": total,
            "today": today,
            "by_status": {s: by_status.get(s, 0) for s in STATUSES},
            "by_camera": [{"camera_id": c, "camera_name": n, "count": k} for c, n, k in by_camera],
            "by_hour": [{"hour": h, "count": by_hour.get(h, 0)} for h in range(24)],
        }

    def close(self) -> None:
        with self.lock:
            self.conn.close()
