//! Storage of correction photos (only for events that need confirmation).

use std::io::ErrorKind;
use std::path::{Component, Path};

use anyhow::Context;
use chrono::{DateTime, Duration, Utc};
use image::codecs::jpeg::JpegEncoder;
use image::{ExtendedColorType, ImageEncoder, RgbImage};
use uuid::Uuid;

use crate::db::Repo;
use crate::preprocess::shrink_for_storage;

const PHOTO_DIR: &str = "koreksi";
const MAX_SHORT_SIDE: u32 = 512;
const JPEG_QUALITY: u8 = 90;
const RETENTION_HOURS: i64 = 24;

/// Shrink, re-encode as JPEG q90 (drops EXIF) and store; returns the path relative to `data_dir`.
pub fn save_correction(img: &RgbImage, data_dir: &Path, id: Uuid) -> anyhow::Result<String> {
    let dir = data_dir.join(PHOTO_DIR);
    std::fs::create_dir_all(&dir).with_context(|| format!("create {}", dir.display()))?;
    let small = shrink_for_storage(img, MAX_SHORT_SIDE);
    let mut buf = Vec::new();
    JpegEncoder::new_with_quality(&mut buf, JPEG_QUALITY).write_image(
        small.as_raw(),
        small.width(),
        small.height(),
        ExtendedColorType::Rgb8,
    )?;
    let rel = format!("{PHOTO_DIR}/{id}.jpg");
    std::fs::write(data_dir.join(&rel), buf).with_context(|| format!("write {rel}"))?;
    Ok(rel)
}

fn is_safe_relative(p: &str) -> bool {
    let path = Path::new(p);
    !p.contains("..")
        && !path.is_absolute()
        && path.components().all(|c| matches!(c, Component::Normal(_)))
}

/// Delete photos of unconfirmed events older than 24h; returns how many were cleared.
pub fn cleanup_expired(repo: &Repo, data_dir: &Path, now: DateTime<Utc>) -> anyhow::Result<usize> {
    let cutoff = now - Duration::hours(RETENTION_HOURS);
    let mut cleared = 0;
    for (id, path) in repo.expired_photos(cutoff)? {
        if !is_safe_relative(&path) {
            tracing::error!(%id, path, "refusing to delete unsafe photo path");
            continue;
        }
        match std::fs::remove_file(data_dir.join(&path)) {
            Ok(()) => {}
            Err(e) if e.kind() == ErrorKind::NotFound => {}
            Err(e) => {
                tracing::error!(%id, path, error = %e, "cannot delete photo");
                continue;
            }
        }
        repo.clear_photo(id)?;
        cleared += 1;
    }
    Ok(cleared)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Event;
    use crate::decision::Decision;
    use chrono::Duration;

    fn event(created_at: DateTime<Utc>, foto: Option<String>) -> Event {
        Event {
            id: Uuid::new_v4(),
            created_at,
            decision: Decision {
                kelas: "plastik".into(),
                kategori: "Anorganik".into(),
                confidence: 0.5,
                probabilitas: vec![("plastik".into(), 0.5)],
                perlu_konfirmasi: true,
                peringatan_b3: false,
            },
            foto_path: foto,
            kategori_manual: None,
            kelas_manual: None,
            confirmed_at: None,
            model_version: "t".into(),
        }
    }

    #[test]
    fn cleanup_expired_removes_file() {
        let dir = tempfile::tempdir().unwrap();
        let repo = Repo::open_in_memory().unwrap();
        let now = Utc::now();
        let img = RgbImage::new(64, 64);
        let mut ids = Vec::new();
        for age in [25, 1] {
            let id = Uuid::new_v4();
            let rel = save_correction(&img, dir.path(), id).unwrap();
            let mut e = event(now - Duration::hours(age), Some(rel));
            e.id = id;
            repo.insert_event(&e).unwrap();
            ids.push(id);
        }
        assert_eq!(cleanup_expired(&repo, dir.path(), now).unwrap(), 1);
        assert!(!dir.path().join(format!("koreksi/{}.jpg", ids[0])).exists());
        assert!(dir.path().join(format!("koreksi/{}.jpg", ids[1])).exists());
        assert!(repo.get_event(ids[0]).unwrap().unwrap().foto_path.is_none());
        assert!(repo.get_event(ids[1]).unwrap().unwrap().foto_path.is_some());
    }

    #[test]
    fn cleanup_ignores_missing_file_and_unsafe_path() {
        let dir = tempfile::tempdir().unwrap();
        let repo = Repo::open_in_memory().unwrap();
        let now = Utc::now();
        let old = now - Duration::hours(30);
        let missing = event(old, Some("koreksi/gone.jpg".into()));
        let evil = event(old, Some("../secret.txt".into()));
        repo.insert_event(&missing).unwrap();
        repo.insert_event(&evil).unwrap();
        assert_eq!(cleanup_expired(&repo, dir.path(), now).unwrap(), 1);
        assert!(repo
            .get_event(evil.id)
            .unwrap()
            .unwrap()
            .foto_path
            .is_some());
    }
}
