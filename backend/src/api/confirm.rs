use std::collections::BTreeSet;

use axum::extract::State;
use chrono::Utc;
use serde::Deserialize;
use serde_json::{json, Value};
use uuid::Uuid;

use super::envelope::Success;
use super::error::ApiJson;
use super::{AppError, AppState};
use crate::labels::Labels;

#[derive(Deserialize)]
pub struct ConfirmRequest {
    id: Uuid,
    kategori: String,
    kelas: Option<String>,
}

fn validate(req: &ConfirmRequest, labels: &Labels) -> Result<(), AppError> {
    let categories: BTreeSet<&str> = labels.category.values().map(String::as_str).collect();
    if !categories.contains(req.kategori.as_str()) {
        return Err(AppError::Unprocessable(format!(
            "kategori must be one of {categories:?}"
        )));
    }
    if let Some(kelas) = &req.kelas {
        if labels.index_of(kelas).is_none() {
            return Err(AppError::Unprocessable(format!("unknown kelas {kelas:?}")));
        }
        if labels.category_of(kelas) != Some(req.kategori.as_str()) {
            return Err(AppError::Unprocessable(
                "kelas does not belong to kategori".into(),
            ));
        }
    }
    Ok(())
}

pub async fn confirm(
    State(s): State<AppState>,
    ApiJson(req): ApiJson<ConfirmRequest>,
) -> Result<Success<Value>, AppError> {
    validate(&req, &s.labels)?;
    let repo = s.repo.clone();
    tokio::task::spawn_blocking(move || {
        repo.confirm(req.id, &req.kategori, req.kelas.as_deref(), Utc::now())
    })
    .await
    .map_err(|e| AppError::Internal(e.into()))??;
    Ok(Success(json!({"confirmed": true})))
}
