use std::net::SocketAddr;
use std::process::exit;
use std::sync::Arc;
use std::time::Duration;

use axum::http::HeaderValue;
use tower_governor::{governor::GovernorConfigBuilder, GovernorLayer};
use tracing_subscriber::EnvFilter;
use waste_backend::api::{build_app, AppState};
use waste_backend::classifier::{missing_model_message, sha256_file, OrtClassifier, MODEL_VERSION};
use waste_backend::config::Config;
use waste_backend::db::Repo;
use waste_backend::labels::Labels;
use waste_backend::photos::cleanup_expired;

const RATE_LIMIT_REPLENISH_MS: u64 = 100; // 10 req/s per IP
const RATE_LIMIT_BURST: u32 = 20;
const CLEANUP_INTERVAL: Duration = Duration::from_secs(3600);

fn fail(msg: impl std::fmt::Display) -> ! {
    eprintln!("{msg}");
    exit(1);
}

/// Runs the photo cleanup on a blocking thread; errors are logged, never fatal.
async fn run_cleanup(repo: Arc<Repo>, data_dir: std::path::PathBuf) {
    let result =
        tokio::task::spawn_blocking(move || cleanup_expired(&repo, &data_dir, chrono::Utc::now()))
            .await;
    match result {
        Ok(Ok(n)) => tracing::info!(cleared = n, "photo cleanup done"),
        Ok(Err(e)) => tracing::error!(error = %e, "photo cleanup failed"),
        Err(e) => tracing::error!(error = %e, "photo cleanup task panicked"),
    }
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let cfg = Config::from_env().unwrap_or_else(|e| fail(format!("Invalid configuration: {e}")));
    if HeaderValue::from_str(&cfg.cors_origin).is_err() {
        fail(format!(
            "Invalid CORS_ORIGIN: {:?} is not a valid header value",
            cfg.cors_origin
        ));
    }

    let model_path = cfg.model_dir.join("model.onnx");
    if !model_path.exists() {
        fail(missing_model_message(&cfg.model_dir));
    }
    match sha256_file(&model_path) {
        Ok(hash) => tracing::info!(sha256 = %hash, "model file"),
        Err(e) => fail(format!("Cannot read model: {e:#}")),
    }

    let labels = Labels::load(&cfg.model_dir.join("labels.json"))
        .unwrap_or_else(|e| fail(format!("Cannot load labels: {e:#}")));
    let classifier = OrtClassifier::load(&model_path)
        .unwrap_or_else(|e| fail(format!("Cannot load model: {e:#}")));

    if let Err(e) = std::fs::create_dir_all(cfg.data_dir.join("koreksi")) {
        fail(format!("Cannot create data directory: {e}"));
    }
    let repo = Repo::open(&cfg.data_dir.join("backend.db"))
        .unwrap_or_else(|e| fail(format!("Cannot open database: {e:#}")));
    let repo = Arc::new(repo);

    let cleanup_repo = repo.clone();
    let cleanup_dir = cfg.data_dir.clone();
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(CLEANUP_INTERVAL);
        loop {
            ticker.tick().await; // first tick fires immediately: startup cleanup
            run_cleanup(cleanup_repo.clone(), cleanup_dir.clone()).await;
        }
    });

    let state = AppState {
        labels: Arc::new(labels),
        classifier: Arc::new(classifier),
        repo,
        thresholds: cfg.thresholds,
        data_dir: cfg.data_dir.clone(),
        model_version: MODEL_VERSION.to_string(),
    };

    let governor = GovernorConfigBuilder::default()
        .per_millisecond(RATE_LIMIT_REPLENISH_MS)
        .burst_size(RATE_LIMIT_BURST)
        .finish()
        .unwrap_or_else(|| fail("Invalid rate limit configuration"));
    let limiter = governor.limiter().clone();
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(Duration::from_secs(60));
        loop {
            ticker.tick().await;
            limiter.retain_recent();
        }
    });

    let app = build_app(state, &cfg.cors_origin).layer(GovernorLayer::new(governor));

    let addr = format!("{}:{}", cfg.host, cfg.port);
    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .unwrap_or_else(|e| fail(format!("Cannot bind {addr}: {e}")));
    tracing::info!(%addr, "server listening");
    if let Err(e) = axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    {
        fail(format!("Server error: {e}"));
    }
}
