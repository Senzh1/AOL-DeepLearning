use std::time::Instant;

use axum::extract::multipart::{Multipart, MultipartError};
use axum::extract::State;
use chrono::Utc;
use serde::ser::SerializeMap;
use serde::{Serialize, Serializer};
use uuid::Uuid;

use super::envelope::Success;
use super::{AppError, AppState};
use crate::db::Event;
use crate::decision::{decide, instruksi_b3, Decision, B3_CLASS};
use crate::labels::Labels;
use crate::photos::save_correction;
use crate::preprocess::{load_image, preprocess};

const IMAGE_FIELD: &str = "image";

/// Serializes `(class, p)` pairs as a JSON object in order, keeping f32 precision.
struct OrderedProbs(Vec<(String, f32)>);

impl Serialize for OrderedProbs {
    fn serialize<S: Serializer>(&self, ser: S) -> Result<S::Ok, S::Error> {
        let mut map = ser.serialize_map(Some(self.0.len()))?;
        for (k, p) in &self.0 {
            map.serialize_entry(k, p)?;
        }
        map.end()
    }
}

#[derive(Serialize)]
pub struct ClassifyResponse {
    id: Uuid,
    kelas: String,
    kategori: String,
    confidence: f32,
    probabilitas: OrderedProbs,
    perlu_konfirmasi: bool,
    peringatan_b3: bool,
    instruksi_b3: Option<&'static str>,
    waktu_inferensi_ms: u64,
}

fn multipart_error(e: MultipartError) -> AppError {
    if e.status() == axum::http::StatusCode::PAYLOAD_TOO_LARGE {
        AppError::PayloadTooLarge
    } else {
        AppError::BadRequest(format!("invalid multipart body: {}", e.body_text()))
    }
}

async fn read_image_field(mut mp: Multipart) -> Result<Vec<u8>, AppError> {
    while let Some(field) = mp.next_field().await.map_err(multipart_error)? {
        if field.name() == Some(IMAGE_FIELD) {
            return Ok(field.bytes().await.map_err(multipart_error)?.to_vec());
        }
    }
    Err(AppError::BadRequest("missing field \"image\"".into()))
}

/// Best-effort removal of a saved photo whose event could not be stored.
fn remove_orphan_photo(s: &AppState, foto_path: Option<&str>) {
    let Some(rel) = foto_path else { return };
    if let Err(e) = std::fs::remove_file(s.data_dir.join(rel)) {
        tracing::error!(path = rel, error = %e, "cannot remove orphan photo");
    }
}

struct Outcome {
    id: Uuid,
    decision: Decision,
    foto_path: Option<String>,
    elapsed_ms: u64,
}

/// CPU-bound pipeline: decode, preprocess, infer, decide, optionally store the photo.
fn run_pipeline(s: &AppState, bytes: &[u8]) -> Result<Outcome, AppError> {
    let start = Instant::now();
    let img = load_image(bytes)?;
    let tensor = preprocess(&img, &s.labels);
    let logits = s.classifier.logits(&tensor)?;
    let decision = decide(&logits, &s.labels, s.thresholds)?;
    let elapsed_ms = u64::try_from(start.elapsed().as_millis()).unwrap_or(u64::MAX);
    let id = Uuid::new_v4();
    let foto_path = if decision.perlu_konfirmasi {
        Some(save_correction(&img, &s.data_dir, id)?)
    } else {
        None
    };
    Ok(Outcome {
        id,
        decision,
        foto_path,
        elapsed_ms,
    })
}

fn to_response(o: &Outcome, labels: &Labels) -> ClassifyResponse {
    let d = &o.decision;
    ClassifyResponse {
        id: o.id,
        kelas: d.kelas.clone(),
        kategori: d.kategori.clone(),
        confidence: d.confidence,
        probabilitas: OrderedProbs(d.probabilitas.clone()),
        perlu_konfirmasi: d.perlu_konfirmasi,
        peringatan_b3: d.peringatan_b3,
        instruksi_b3: (labels.category_of(B3_CLASS) == Some(d.kategori.as_str()))
            .then(instruksi_b3),
        waktu_inferensi_ms: o.elapsed_ms,
    }
}

pub async fn classify(
    State(s): State<AppState>,
    multipart: Result<Multipart, axum::extract::multipart::MultipartRejection>,
) -> Result<Success<ClassifyResponse>, AppError> {
    let mp = multipart.map_err(|e| AppError::BadRequest(e.body_text()))?;
    let bytes = read_image_field(mp).await?;
    let labels = s.labels.clone();
    let state = s;
    let outcome = tokio::task::spawn_blocking(move || {
        let o = run_pipeline(&state, &bytes)?;
        let event = Event {
            id: o.id,
            created_at: Utc::now(),
            decision: o.decision.clone(),
            foto_path: o.foto_path.clone(),
            kategori_manual: None,
            kelas_manual: None,
            confirmed_at: None,
            model_version: state.model_version.clone(),
        };
        if let Err(e) = state.repo.insert_event(&event) {
            remove_orphan_photo(&state, o.foto_path.as_deref());
            return Err(e.into());
        }
        Ok::<Outcome, AppError>(o)
    })
    .await
    .map_err(|e| AppError::Internal(e.into()))??;
    Ok(Success(to_response(&outcome, &labels)))
}
