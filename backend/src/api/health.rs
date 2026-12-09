use axum::extract::State;
use serde_json::{json, Value};

use super::envelope::Success;
use super::AppState;

pub async fn health(State(s): State<AppState>) -> Success<Value> {
    Success(json!({"status": "ok", "model_version": s.model_version, "model_loaded": true}))
}
