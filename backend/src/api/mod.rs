//! HTTP API: router, shared state, CORS and body limit.

mod classify;
mod confirm;
mod envelope;
mod error;
mod health;
mod stats;

use std::path::PathBuf;
use std::sync::Arc;

use axum::extract::DefaultBodyLimit;
use axum::http::{header, HeaderValue, Method};
use axum::routing::{get, post};
use axum::Router;
use tower_http::cors::CorsLayer;

pub use error::AppError;

use crate::classifier::Classifier;
use crate::config::Thresholds;
use crate::db::Repo;
use crate::labels::Labels;

const MAX_BODY_BYTES: usize = 10 * 1024 * 1024;

#[derive(Clone)]
pub struct AppState {
    pub labels: Arc<Labels>,
    pub classifier: Arc<dyn Classifier>,
    pub repo: Arc<Repo>,
    pub thresholds: Thresholds,
    pub data_dir: PathBuf,
    pub model_version: String,
}

/// Build the router. An unparsable `cors_origin` is logged and CORS is left disabled
/// (the server still starts; browsers on other origins are then blocked).
pub fn build_app(state: AppState, cors_origin: &str) -> Router {
    let router = Router::new()
        .route("/classify", post(classify::classify))
        .route("/confirm", post(confirm::confirm))
        .route("/stats", get(stats::stats))
        .route("/health", get(health::health))
        .fallback(|| async { AppError::NotFoundRoute })
        .method_not_allowed_fallback(|| async { AppError::MethodNotAllowed })
        .layer(DefaultBodyLimit::max(MAX_BODY_BYTES))
        .with_state(state);
    match HeaderValue::from_str(cors_origin) {
        Ok(origin) => router.layer(
            CorsLayer::new()
                .allow_origin(origin)
                .allow_methods([Method::GET, Method::POST])
                .allow_headers([header::CONTENT_TYPE]),
        ),
        Err(e) => {
            tracing::error!(cors_origin, error = %e, "invalid CORS origin; CORS disabled");
            router
        }
    }
}
