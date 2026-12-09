use axum::extract::State;

use super::envelope::Success;
use super::{AppError, AppState};
use crate::db::Stats;

pub async fn stats(State(s): State<AppState>) -> Result<Success<Stats>, AppError> {
    let repo = s.repo.clone();
    let stats = tokio::task::spawn_blocking(move || repo.stats())
        .await
        .map_err(|e| AppError::Internal(e.into()))??;
    Ok(Success(stats))
}
