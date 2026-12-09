//! SQLite repository: one event per classification, manual confirmation, stats.

use std::collections::BTreeMap;
use std::path::Path;
use std::sync::{Mutex, MutexGuard};

use anyhow::{anyhow, Context};
use chrono::{DateTime, SecondsFormat, Utc};
use rusqlite::{params, Connection, Row};
use serde::Serialize;
use uuid::Uuid;

use crate::decision::Decision;

const BUSY_TIMEOUT_MS: u64 = 5_000;
const B3_CATEGORY: &str = "B3";

const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    kelas_prediksi TEXT NOT NULL,
    kategori_prediksi TEXT NOT NULL,
    confidence REAL NOT NULL,
    probabilitas TEXT NOT NULL,
    perlu_konfirmasi INTEGER NOT NULL,
    peringatan_b3 INTEGER NOT NULL,
    foto_path TEXT,
    kategori_manual TEXT,
    kelas_manual TEXT,
    confirmed_at TEXT,
    model_version TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at);
";

const SELECT_EVENT: &str = "SELECT id, created_at, kelas_prediksi, kategori_prediksi, confidence, \
    probabilitas, perlu_konfirmasi, peringatan_b3, foto_path, kategori_manual, kelas_manual, \
    confirmed_at, model_version FROM events";

const FINAL_KATEGORI: &str = "COALESCE(kategori_manual, kategori_prediksi)";

pub struct Repo {
    conn: Mutex<Connection>,
}

#[derive(Debug, Clone)]
pub struct Event {
    pub id: Uuid,
    pub created_at: DateTime<Utc>,
    pub decision: Decision,
    pub foto_path: Option<String>,
    pub kategori_manual: Option<String>,
    pub kelas_manual: Option<String>,
    pub confirmed_at: Option<DateTime<Utc>>,
    pub model_version: String,
}

#[derive(Debug, thiserror::Error)]
pub enum ConfirmError {
    #[error("event not found")]
    NotFound,
    #[error("event does not need confirmation")]
    NotPending,
    #[error("event already confirmed")]
    AlreadyConfirmed,
    #[error("database error: {0}")]
    Db(#[from] anyhow::Error),
}

#[derive(Debug, Serialize)]
pub struct Stats {
    pub total: u64,
    pub per_kategori: BTreeMap<String, u64>,
    pub per_kelas: BTreeMap<String, u64>,
    pub perlu_konfirmasi: u64,
    pub dikonfirmasi: u64,
    pub koreksi_beda: u64,
    pub b3_final: u64,
    pub peringatan_b3: u64,
}

fn to_u64(n: i64) -> u64 {
    u64::try_from(n).unwrap_or(0)
}

fn ts(t: DateTime<Utc>) -> String {
    t.to_rfc3339_opts(SecondsFormat::Micros, true)
}

fn parse_ts(s: &str) -> anyhow::Result<DateTime<Utc>> {
    Ok(DateTime::parse_from_rfc3339(s)
        .with_context(|| format!("invalid timestamp {s:?}"))?
        .with_timezone(&Utc))
}

fn probs_to_json(p: &[(String, f32)]) -> anyhow::Result<String> {
    let mut map = serde_json::Map::new();
    for (k, v) in p {
        map.insert(k.clone(), serde_json::Value::from(f64::from(*v)));
    }
    Ok(serde_json::to_string(&map)?)
}

fn probs_from_json(s: &str) -> anyhow::Result<Vec<(String, f32)>> {
    let map: serde_json::Map<String, serde_json::Value> = serde_json::from_str(s)?;
    map.into_iter()
        .map(|(k, v)| {
            let p = v
                .as_f64()
                .ok_or_else(|| anyhow!("probability for {k:?} is not a number"))?;
            Ok((k, p as f32))
        })
        .collect()
}

fn row_to_event(row: &Row<'_>) -> anyhow::Result<Event> {
    let id: String = row.get(0)?;
    let created_at: String = row.get(1)?;
    let probs: String = row.get(5)?;
    let confirmed_at: Option<String> = row.get(11)?;
    Ok(Event {
        id: Uuid::parse_str(&id).context("invalid event id")?,
        created_at: parse_ts(&created_at)?,
        decision: Decision {
            kelas: row.get(2)?,
            kategori: row.get(3)?,
            confidence: row.get::<_, f64>(4)? as f32,
            probabilitas: probs_from_json(&probs)?,
            perlu_konfirmasi: row.get::<_, i64>(6)? != 0,
            peringatan_b3: row.get::<_, i64>(7)? != 0,
        },
        foto_path: row.get(8)?,
        kategori_manual: row.get(9)?,
        kelas_manual: row.get(10)?,
        confirmed_at: confirmed_at.as_deref().map(parse_ts).transpose()?,
        model_version: row.get(12)?,
    })
}

fn count_map(conn: &Connection, sql: &str) -> anyhow::Result<BTreeMap<String, u64>> {
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], |r| {
        Ok((r.get::<_, String>(0)?, to_u64(r.get::<_, i64>(1)?)))
    })?;
    Ok(rows.collect::<Result<_, _>>()?)
}

fn count(conn: &Connection, where_clause: &str) -> anyhow::Result<u64> {
    let sql = format!("SELECT COUNT(*) FROM events WHERE {where_clause}");
    Ok(to_u64(conn.query_row(&sql, [], |r| r.get(0))?))
}

impl Repo {
    pub fn open(path: &Path) -> anyhow::Result<Repo> {
        let conn = Connection::open(path)
            .with_context(|| format!("cannot open database {}", path.display()))?;
        conn.busy_timeout(std::time::Duration::from_millis(BUSY_TIMEOUT_MS))?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        Self::init(conn)
    }

    pub fn open_in_memory() -> anyhow::Result<Repo> {
        Self::init(Connection::open_in_memory()?)
    }

    fn init(conn: Connection) -> anyhow::Result<Repo> {
        conn.execute_batch(SCHEMA)?;
        Ok(Repo {
            conn: Mutex::new(conn),
        })
    }

    fn lock(&self) -> anyhow::Result<MutexGuard<'_, Connection>> {
        self.conn
            .lock()
            .map_err(|_| anyhow!("database mutex poisoned"))
    }

    pub fn insert_event(&self, e: &Event) -> anyhow::Result<()> {
        let probs = probs_to_json(&e.decision.probabilitas)?;
        let conn = self.lock()?;
        conn.execute(
            "INSERT INTO events (id, created_at, kelas_prediksi, kategori_prediksi, confidence, \
             probabilitas, perlu_konfirmasi, peringatan_b3, foto_path, kategori_manual, \
             kelas_manual, confirmed_at, model_version) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
            params![
                e.id.to_string(),
                ts(e.created_at),
                e.decision.kelas,
                e.decision.kategori,
                f64::from(e.decision.confidence),
                probs,
                e.decision.perlu_konfirmasi,
                e.decision.peringatan_b3,
                e.foto_path,
                e.kategori_manual,
                e.kelas_manual,
                e.confirmed_at.map(ts),
                e.model_version,
            ],
        )?;
        Ok(())
    }

    pub fn get_event(&self, id: Uuid) -> anyhow::Result<Option<Event>> {
        let conn = self.lock()?;
        Self::get_locked(&conn, id)
    }

    fn get_locked(conn: &Connection, id: Uuid) -> anyhow::Result<Option<Event>> {
        let sql = format!("{SELECT_EVENT} WHERE id = ?1");
        let mut stmt = conn.prepare(&sql)?;
        let mut rows = stmt.query(params![id.to_string()])?;
        match rows.next()? {
            Some(row) => Ok(Some(row_to_event(row)?)),
            None => Ok(None),
        }
    }

    pub fn confirm(
        &self,
        id: Uuid,
        kategori: &str,
        kelas: Option<&str>,
        now: DateTime<Utc>,
    ) -> Result<(), ConfirmError> {
        let conn = self.lock()?;
        let changed = conn
            .execute(
                "UPDATE events SET kategori_manual = ?1, kelas_manual = ?2, confirmed_at = ?3 \
                 WHERE id = ?4 AND perlu_konfirmasi = 1 AND confirmed_at IS NULL",
                params![kategori, kelas, ts(now), id.to_string()],
            )
            .map_err(anyhow::Error::from)?;
        if changed == 1 {
            return Ok(());
        }
        match Self::get_locked(&conn, id)? {
            None => Err(ConfirmError::NotFound),
            Some(e) if !e.decision.perlu_konfirmasi => Err(ConfirmError::NotPending),
            Some(_) => Err(ConfirmError::AlreadyConfirmed),
        }
    }

    pub fn stats(&self) -> anyhow::Result<Stats> {
        let conn = self.lock()?;
        Ok(Stats {
            total: count(&conn, "1 = 1")?,
            per_kategori: count_map(
                &conn,
                &format!("SELECT {FINAL_KATEGORI}, COUNT(*) FROM events GROUP BY 1"),
            )?,
            per_kelas: count_map(
                &conn,
                "SELECT kelas_prediksi, COUNT(*) FROM events GROUP BY 1",
            )?,
            perlu_konfirmasi: count(&conn, "perlu_konfirmasi = 1")?,
            dikonfirmasi: count(&conn, "confirmed_at IS NOT NULL")?,
            koreksi_beda: count(
                &conn,
                "confirmed_at IS NOT NULL AND kategori_manual <> kategori_prediksi",
            )?,
            b3_final: to_u64(conn.query_row(
                &format!("SELECT COUNT(*) FROM events WHERE {FINAL_KATEGORI} = ?1"),
                params![B3_CATEGORY],
                |r| r.get(0),
            )?),
            peringatan_b3: count(&conn, "peringatan_b3 = 1")?,
        })
    }

    pub fn expired_photos(&self, cutoff: DateTime<Utc>) -> anyhow::Result<Vec<(Uuid, String)>> {
        let conn = self.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, foto_path FROM events \
             WHERE confirmed_at IS NULL AND foto_path IS NOT NULL AND created_at < ?1 \
             ORDER BY created_at",
        )?;
        let rows = stmt.query_map(params![ts(cutoff)], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
        })?;
        rows.map(|r| {
            let (id, path) = r?;
            Ok((Uuid::parse_str(&id).context("invalid event id")?, path))
        })
        .collect()
    }

    pub fn clear_photo(&self, id: Uuid) -> anyhow::Result<()> {
        let conn = self.lock()?;
        conn.execute(
            "UPDATE events SET foto_path = NULL WHERE id = ?1 AND confirmed_at IS NULL",
            params![id.to_string()],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::decision::Decision;
    use chrono::{Duration, SubsecRound, Utc};
    use std::sync::Arc;
    use uuid::Uuid;

    const CLASSES: [&str; 6] = ["b3", "kaca", "kertas", "organik", "plastik", "logam"];

    fn decision(kelas: &str, kategori: &str, ragu: bool, b3: bool) -> Decision {
        Decision {
            kelas: kelas.into(),
            kategori: kategori.into(),
            confidence: 0.93,
            probabilitas: CLASSES
                .iter()
                .enumerate()
                .map(|(i, c)| (c.to_string(), 0.01 + i as f32 * 0.1))
                .collect(),
            perlu_konfirmasi: ragu,
            peringatan_b3: b3,
        }
    }

    fn event(d: Decision) -> Event {
        Event {
            id: Uuid::new_v4(),
            created_at: Utc::now(),
            decision: d,
            foto_path: None,
            kategori_manual: None,
            kelas_manual: None,
            confirmed_at: None,
            model_version: "mnv3_v1".into(),
        }
    }

    #[test]
    fn insert_and_get_roundtrip() {
        let repo = Repo::open_in_memory().unwrap();
        let mut e = event(decision("plastik", "Anorganik", true, true));
        e.foto_path = Some("koreksi/x.jpg".into());
        repo.insert_event(&e).unwrap();
        let g = repo.get_event(e.id).unwrap().unwrap();
        assert_eq!(g.id, e.id);
        assert_eq!(g.created_at, e.created_at.trunc_subsecs(6));
        assert_eq!(g.decision.kelas, "plastik");
        assert_eq!(g.decision.kategori, "Anorganik");
        assert_eq!(g.decision.confidence, 0.93f32);
        assert_eq!(g.decision.probabilitas, e.decision.probabilitas);
        assert!(g.decision.perlu_konfirmasi);
        assert!(g.decision.peringatan_b3);
        assert_eq!(g.foto_path.as_deref(), Some("koreksi/x.jpg"));
        assert!(g.kategori_manual.is_none() && g.kelas_manual.is_none());
        assert!(g.confirmed_at.is_none());
        assert_eq!(g.model_version, "mnv3_v1");
        assert!(repo.get_event(Uuid::new_v4()).unwrap().is_none());
    }

    #[test]
    fn confirm_pending_ok_then_conflict() {
        let repo = Repo::open_in_memory().unwrap();
        let e = event(decision("kaca", "Anorganik", true, false));
        repo.insert_event(&e).unwrap();
        let now = Utc::now();
        repo.confirm(e.id, "Organik", Some("organik"), now).unwrap();
        let g = repo.get_event(e.id).unwrap().unwrap();
        assert_eq!(g.kategori_manual.as_deref(), Some("Organik"));
        assert_eq!(g.kelas_manual.as_deref(), Some("organik"));
        assert_eq!(g.confirmed_at, Some(now.trunc_subsecs(6)));
        let r = repo.confirm(e.id, "B3", None, now);
        assert!(matches!(r, Err(ConfirmError::AlreadyConfirmed)));
    }

    #[test]
    fn confirm_not_pending_and_not_found() {
        let repo = Repo::open_in_memory().unwrap();
        let e = event(decision("plastik", "Anorganik", false, false));
        repo.insert_event(&e).unwrap();
        let r = repo.confirm(e.id, "Organik", None, Utc::now());
        assert!(matches!(r, Err(ConfirmError::NotPending)));
        let r = repo.confirm(Uuid::new_v4(), "Organik", None, Utc::now());
        assert!(matches!(r, Err(ConfirmError::NotFound)));
    }

    #[test]
    fn concurrent_confirm_exactly_one_wins() {
        let dir = tempfile::tempdir().unwrap();
        let repo = Arc::new(Repo::open(&dir.path().join("t.db")).unwrap());
        let e = event(decision("kaca", "Anorganik", true, false));
        repo.insert_event(&e).unwrap();
        let handles: Vec<_> = (0..8)
            .map(|_| {
                let repo = Arc::clone(&repo);
                let id = e.id;
                std::thread::spawn(move || repo.confirm(id, "Organik", None, Utc::now()))
            })
            .collect();
        let results: Vec<_> = handles.into_iter().map(|h| h.join().unwrap()).collect();
        let ok = results.iter().filter(|r| r.is_ok()).count();
        let conflict = results
            .iter()
            .filter(|r| matches!(r, Err(ConfirmError::AlreadyConfirmed)))
            .count();
        assert_eq!(ok, 1);
        assert_eq!(conflict, 7);
    }

    #[test]
    fn stats_definitions() {
        let repo = Repo::open_in_memory().unwrap();
        let now = Utc::now();
        let evs = [
            event(decision("plastik", "Anorganik", false, false)),
            event(decision("kaca", "Anorganik", true, false)),
            event(decision("organik", "Organik", true, false)),
            event(decision("b3", "B3", false, false)),
            event(decision("kaca", "Anorganik", true, true)),
        ];
        for e in &evs {
            repo.insert_event(e).unwrap();
        }
        repo.confirm(evs[1].id, "Organik", None, now).unwrap();
        repo.confirm(evs[2].id, "Organik", None, now).unwrap();
        let s = repo.stats().unwrap();
        assert_eq!(s.total, 5);
        let kat: Vec<_> = s
            .per_kategori
            .iter()
            .map(|(k, v)| (k.as_str(), *v))
            .collect();
        assert_eq!(kat, [("Anorganik", 2), ("B3", 1), ("Organik", 2)]);
        let kel: Vec<_> = s.per_kelas.iter().map(|(k, v)| (k.as_str(), *v)).collect();
        assert_eq!(
            kel,
            [("b3", 1), ("kaca", 2), ("organik", 1), ("plastik", 1)]
        );
        assert_eq!(s.perlu_konfirmasi, 3);
        assert_eq!(s.dikonfirmasi, 2);
        assert_eq!(s.koreksi_beda, 1);
        assert_eq!(s.b3_final, 1);
        assert_eq!(s.peringatan_b3, 1);
    }

    #[test]
    fn expired_photos_only_old_unconfirmed() {
        let repo = Repo::open_in_memory().unwrap();
        let now = Utc::now();
        let mk = |age_h: i64, path: &str| {
            let mut e = event(decision("kaca", "Anorganik", true, false));
            e.created_at = now - Duration::hours(age_h);
            e.foto_path = Some(path.into());
            e
        };
        let old = mk(30, "old.jpg");
        let old_confirmed = mk(30, "oldc.jpg");
        let fresh = mk(1, "fresh.jpg");
        for e in [&old, &old_confirmed, &fresh] {
            repo.insert_event(e).unwrap();
        }
        repo.confirm(old_confirmed.id, "Organik", None, now)
            .unwrap();
        let cutoff = now - Duration::hours(24);
        let got = repo.expired_photos(cutoff).unwrap();
        assert_eq!(got, vec![(old.id, "old.jpg".to_string())]);
        repo.clear_photo(old.id).unwrap();
        assert!(repo.expired_photos(cutoff).unwrap().is_empty());
        assert!(repo.get_event(old.id).unwrap().unwrap().foto_path.is_none());
    }
}
