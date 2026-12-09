
mod classify;
mod confirm;
mod envelope;
mod error;
mod health;
mod stats;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use axum::extract::DefaultBodyLimit;
use axum::http::{header, HeaderValue, Method};
use axum::routing::{get, post};
use axum::Router;
use tower_governor::governor::GovernorConfigBuilder;
use tower_governor::key_extractor::SmartIpKeyExtractor;
use tower_governor::GovernorLayer;
use tower_http::cors::CorsLayer;

pub use error::AppError;

use crate::classifier::Classifier;
use crate::config::{RateLimit, Thresholds};
use crate::db::Repo;
use crate::labels::Labels;

const MAX_BODY_BYTES: usize = 10 * 1024 * 1024;
const LIMITER_CLEANUP_INTERVAL: Duration = Duration::from_secs(60);

#[derive(Clone)]
pub struct AppState {
    pub labels: Arc<Labels>,
    pub classifier: Arc<dyn Classifier>,
    pub repo: Arc<Repo>,
    pub thresholds: Thresholds,
    pub data_dir: PathBuf,
    pub model_version: String,
}

pub fn build_app(state: AppState, cors_origin: &str, rate_limit: Option<RateLimit>) -> Router {
    let router = Router::new()
        .route("/classify", post(classify::classify))
        .route("/confirm", post(confirm::confirm))
        .route("/stats", get(stats::stats))
        .route("/health", get(health::health))
        .fallback(|| async { AppError::NotFoundRoute })
        .method_not_allowed_fallback(|| async { AppError::MethodNotAllowed })
        .layer(DefaultBodyLimit::max(MAX_BODY_BYTES))
        .with_state(state);
    let router = match rate_limit {
        Some(limit) => with_rate_limit(router, limit),
        None => router,
    };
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

macro_rules! governed {
    ($router:expr, $builder:expr) => {{
        let config = $builder
            .finish()
            .expect("rate limit values are validated non-zero");
        let limiter = config.limiter().clone();
        tokio::spawn(async move {
            let mut ticker = tokio::time::interval(LIMITER_CLEANUP_INTERVAL);
            loop {
                ticker.tick().await;
                limiter.retain_recent();
            }
        });
        $router.layer(GovernorLayer::new(config))
    }};
}

fn with_rate_limit(router: Router, limit: RateLimit) -> Router {
    let replenish_ms = (1000 / u64::from(limit.per_sec.max(1))).max(1);
    let mut builder = GovernorConfigBuilder::default();
    builder
        .per_millisecond(replenish_ms)
        .burst_size(limit.burst);
    if limit.trust_proxy {
        governed!(router, builder.key_extractor(SmartIpKeyExtractor))
    } else {
        governed!(router, builder)
    }
}
