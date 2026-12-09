use std::net::SocketAddr;
use std::path::Path;
use std::sync::Arc;

use axum::body::Body;
use axum::http::{header, Request, StatusCode};
use axum::Router;
use image::codecs::jpeg::JpegEncoder;
use image::{ExtendedColorType, ImageEncoder, ImageReader};
use serde_json::{json, Value};
use tempfile::TempDir;
use tower::ServiceExt;
use waste_backend::api::{build_app, AppState};
use waste_backend::classifier::Classifier;
use waste_backend::config::{RateLimit, Thresholds};
use waste_backend::db::Repo;
use waste_backend::labels::Labels;

const BOUNDARY: &str = "XBOUNDARYX";
const LABELS_JSON: &str = r#"{"classes":["organik","plastik","kertas","logam","kaca","b3"],
"category":{"organik":"Organik","plastik":"Anorganik","kertas":"Anorganik","logam":"Anorganik","kaca":"Anorganik","b3":"B3"},
"mean":[0.485,0.456,0.406],"std":[0.229,0.224,0.225],"input_size":224,"resize":256}"#;

struct Fake(Result<Vec<f32>, String>);

impl Classifier for Fake {
    fn logits(&self, _: &[f32]) -> anyhow::Result<Vec<f32>> {
        self.0.clone().map_err(|e| anyhow::anyhow!(e))
    }
}

/// Logits whose softmax equals `probs` (probs must sum to 1).
fn logits_for(probs: [f32; 6]) -> Fake {
    Fake(Ok(probs.iter().map(|p| p.ln()).collect()))
}

struct Ctx {
    app: Router,
    repo: Arc<Repo>,
    dir: TempDir,
}

fn ctx(fake: Fake) -> Ctx {
    ctx_with(fake, None)
}

fn ctx_with(fake: Fake, rate_limit: Option<RateLimit>) -> Ctx {
    let dir = tempfile::tempdir().unwrap();
    let repo = Arc::new(Repo::open_in_memory().unwrap());
    let state = AppState {
        labels: Arc::new(serde_json::from_str::<Labels>(LABELS_JSON).unwrap()),
        classifier: Arc::new(fake),
        repo: repo.clone(),
        thresholds: Thresholds {
            conf: 0.6,
            b3_alert: 0.3,
        },
        data_dir: dir.path().to_path_buf(),
        model_version: "mnv3_v1".into(),
    };
    Ctx {
        app: build_app(state, "http://localhost:3000", rate_limit),
        repo,
        dir,
    }
}

fn jpeg(w: u32, h: u32) -> Vec<u8> {
    let img = image::RgbImage::from_fn(w, h, |x, y| {
        image::Rgb([(x % 256) as u8, (y % 256) as u8, 90])
    });
    let mut buf = Vec::new();
    JpegEncoder::new_with_quality(&mut buf, 85)
        .write_image(img.as_raw(), w, h, ExtendedColorType::Rgb8)
        .unwrap();
    buf
}

fn multipart(field: &str, data: &[u8]) -> Request<Body> {
    let mut body = format!(
        "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"{field}\"; filename=\"a.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n"
    )
    .into_bytes();
    body.extend_from_slice(data);
    body.extend_from_slice(format!("\r\n--{BOUNDARY}--\r\n").as_bytes());
    Request::post("/classify")
        .header(
            header::CONTENT_TYPE,
            format!("multipart/form-data; boundary={BOUNDARY}"),
        )
        .body(Body::from(body))
        .unwrap()
}

fn json_req(uri: &str, body: &str) -> Request<Body> {
    Request::post(uri)
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(body.to_string()))
        .unwrap()
}

async fn send(app: &Router, req: Request<Body>) -> (StatusCode, Value) {
    let resp = app.clone().oneshot(req).await.unwrap();
    let status = resp.status();
    let bytes = axum::body::to_bytes(resp.into_body(), usize::MAX)
        .await
        .unwrap();
    (
        status,
        serde_json::from_slice(&bytes).unwrap_or(Value::Null),
    )
}

fn photo_files(dir: &Path) -> Vec<std::path::PathBuf> {
    match std::fs::read_dir(dir.join("koreksi")) {
        Ok(rd) => rd.map(|e| e.unwrap().path()).collect(),
        Err(_) => vec![],
    }
}

const CONFIDENT_PLASTIK: [f32; 6] = [0.01, 0.93, 0.02, 0.02, 0.01, 0.01];
const UNCERTAIN: [f32; 6] = [0.5, 0.2, 0.1, 0.1, 0.05, 0.05];
const B3_HIGH: [f32; 6] = [0.02, 0.02, 0.02, 0.02, 0.02, 0.9];

#[tokio::test]
async fn classify_confident_no_photo() {
    let c = ctx(logits_for(CONFIDENT_PLASTIK));
    let (st, v) = send(&c.app, multipart("image", &jpeg(300, 300))).await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(v["success"], true);
    assert!(v["error"].is_null());
    let d = &v["data"];
    assert_eq!(d["kelas"], "plastik");
    assert_eq!(d["kategori"], "Anorganik");
    assert_eq!(d["perlu_konfirmasi"], false);
    assert!(d["instruksi_b3"].is_null());
    assert!(d["probabilitas"].is_object());
    assert_eq!(d["probabilitas"]["plastik"], d["confidence"]);
    let keys: Vec<&String> = d["probabilitas"].as_object().unwrap().keys().collect();
    assert_eq!(
        keys,
        ["organik", "plastik", "kertas", "logam", "kaca", "b3"]
    );
    assert!(d["waktu_inferensi_ms"].is_u64());
    assert!(d["id"].is_string());
    assert!(photo_files(c.dir.path()).is_empty());
    let (_, s) = send(&c.app, Request::get("/stats").body(Body::empty()).unwrap()).await;
    assert_eq!(s["data"]["total"], 1);
}

#[tokio::test]
async fn classify_uncertain_saves_photo() {
    let c = ctx(logits_for(UNCERTAIN));
    let (st, v) = send(&c.app, multipart("image", &jpeg(1200, 900))).await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(v["data"]["perlu_konfirmasi"], true);
    let id = v["data"]["id"].as_str().unwrap();
    let path = c.dir.path().join(format!("koreksi/{id}.jpg"));
    assert!(path.exists());
    let img = ImageReader::open(&path).unwrap().decode().unwrap();
    assert_eq!(img.width().min(img.height()), 512);
}

#[tokio::test]
async fn classify_b3_has_instruction() {
    let c = ctx(logits_for(B3_HIGH));
    let (st, v) = send(&c.app, multipart("image", &jpeg(300, 300))).await;
    assert_eq!(st, StatusCode::OK);
    assert!(v["data"]["instruksi_b3"].is_string());
}

#[tokio::test]
async fn classify_rejects_non_image() {
    let c = ctx(logits_for(CONFIDENT_PLASTIK));
    let (st, v) = send(&c.app, multipart("image", b"hello text")).await;
    assert_eq!(st, StatusCode::UNSUPPORTED_MEDIA_TYPE);
    assert_eq!(v["success"], false);
}

#[tokio::test]
async fn classify_corrupt_jpeg() {
    let c = ctx(logits_for(CONFIDENT_PLASTIK));
    let data = jpeg(300, 300);
    let (st, v) = send(&c.app, multipart("image", &data[..200])).await;
    assert_eq!(st, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(v["success"], false);
}

#[tokio::test]
async fn classify_missing_field() {
    let c = ctx(logits_for(CONFIDENT_PLASTIK));
    let (st, v) = send(&c.app, multipart("other", &jpeg(100, 100))).await;
    assert_eq!(st, StatusCode::BAD_REQUEST);
    assert_eq!(v["success"], false);
}

#[tokio::test]
async fn classify_too_large() {
    let c = ctx(logits_for(CONFIDENT_PLASTIK));
    let big = vec![0u8; 11 * 1024 * 1024];
    let (st, v) = send(&c.app, multipart("image", &big)).await;
    assert_eq!(st, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(v["success"], false);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn classify_concurrent() {
    let c = ctx(logits_for(CONFIDENT_PLASTIK));
    let data = jpeg(300, 300);
    let mut set = tokio::task::JoinSet::new();
    for _ in 0..8 {
        let app = c.app.clone();
        let req = multipart("image", &data);
        set.spawn(async move { send(&app, req).await.0 });
    }
    while let Some(st) = set.join_next().await {
        assert_eq!(st.unwrap(), StatusCode::OK);
    }
    let (_, s) = send(&c.app, Request::get("/stats").body(Body::empty()).unwrap()).await;
    assert_eq!(s["data"]["total"], 8);
}

#[tokio::test]
async fn confirm_flow() {
    let c = ctx(logits_for(UNCERTAIN));
    let (_, v) = send(&c.app, multipart("image", &jpeg(300, 300))).await;
    let id = v["data"]["id"].as_str().unwrap().to_string();
    let body = json!({"id": id, "kategori": "Organik", "kelas": "organik"}).to_string();
    let (st, v) = send(&c.app, json_req("/confirm", &body)).await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(v["success"], true);
    let (st, _) = send(&c.app, json_req("/confirm", &body)).await;
    assert_eq!(st, StatusCode::CONFLICT);
    let random = json!({"id": uuid::Uuid::new_v4(), "kategori": "Organik"}).to_string();
    let (st, _) = send(&c.app, json_req("/confirm", &random)).await;
    assert_eq!(st, StatusCode::NOT_FOUND);

    let c2 = ctx(logits_for(CONFIDENT_PLASTIK));
    let (_, v) = send(&c2.app, multipart("image", &jpeg(300, 300))).await;
    let body = json!({"id": v["data"]["id"], "kategori": "Anorganik"}).to_string();
    let (st, _) = send(&c2.app, json_req("/confirm", &body)).await;
    assert_eq!(st, StatusCode::CONFLICT);
    assert_eq!(c2.repo.stats().unwrap().total, 1);
}

#[tokio::test]
async fn confirm_validation() {
    let c = ctx(logits_for(UNCERTAIN));
    let id = uuid::Uuid::new_v4();
    let cases = [
        json!({"id": id, "kategori": "Sampah"}).to_string(),
        json!({"id": id, "kategori": "Organik", "kelas": "kaca"}).to_string(),
        json!({"id": id, "kategori": "Organik", "kelas": "nope"}).to_string(),
        json!({"id": "not-a-uuid", "kategori": "Organik"}).to_string(),
        json!({"kategori": "Organik"}).to_string(),
        "{not json".to_string(),
    ];
    for body in cases {
        let (st, v) = send(&c.app, json_req("/confirm", &body)).await;
        assert_eq!(st, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
        assert_eq!(v["success"], false, "{body}");
    }
}

#[tokio::test]
async fn stats_shape() {
    let c = ctx(logits_for(UNCERTAIN));
    send(&c.app, multipart("image", &jpeg(100, 100))).await;
    let (st, v) = send(&c.app, Request::get("/stats").body(Body::empty()).unwrap()).await;
    assert_eq!(st, StatusCode::OK);
    let expected = serde_json::to_value(c.repo.stats().unwrap()).unwrap();
    assert_eq!(v["data"], expected);
    for k in [
        "total",
        "per_kategori",
        "per_kelas",
        "perlu_konfirmasi",
        "dikonfirmasi",
        "koreksi_beda",
        "b3_final",
        "peringatan_b3",
    ] {
        assert!(v["data"].get(k).is_some(), "missing {k}");
    }
}

#[tokio::test]
async fn health_ok() {
    let c = ctx(logits_for(UNCERTAIN));
    let (st, v) = send(&c.app, Request::get("/health").body(Body::empty()).unwrap()).await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(
        v["data"],
        json!({"status": "ok", "model_version": "mnv3_v1", "model_loaded": true})
    );
}

#[tokio::test]
async fn classifier_error_is_generic_500() {
    let c = ctx(Fake(Err("secret C:\\x".into())));
    let (st, v) = send(&c.app, multipart("image", &jpeg(100, 100))).await;
    assert_eq!(st, StatusCode::INTERNAL_SERVER_ERROR);
    assert_eq!(v["error"], "internal error");
    assert_eq!(v["success"], false);
}

#[tokio::test]
async fn unknown_route_and_method_use_envelope() {
    let c = ctx(logits_for(UNCERTAIN));
    let (st, v) = send(&c.app, Request::get("/nope").body(Body::empty()).unwrap()).await;
    assert_eq!(st, StatusCode::NOT_FOUND);
    assert_eq!(v["success"], false);
    assert_eq!(v["error"], "not found");
    let (st, v) = send(
        &c.app,
        Request::get("/classify").body(Body::empty()).unwrap(),
    )
    .await;
    assert_eq!(st, StatusCode::METHOD_NOT_ALLOWED);
    assert_eq!(v["success"], false);
}

const ORIGIN: &str = "http://localhost:3000";

fn health_req(peer: &str, forwarded: Option<&str>) -> Request<Body> {
    let mut builder = Request::get("/health").header(header::ORIGIN, ORIGIN);
    if let Some(ip) = forwarded {
        builder = builder.header("x-forwarded-for", ip);
    }
    let mut req = builder.body(Body::empty()).unwrap();
    let addr: SocketAddr = format!("{peer}:4000").parse().unwrap();
    req.extensions_mut()
        .insert(axum::extract::ConnectInfo(addr));
    req
}

async fn status_of(app: &Router, req: Request<Body>) -> (StatusCode, Option<String>) {
    let resp = app.clone().oneshot(req).await.unwrap();
    let cors = resp
        .headers()
        .get(header::ACCESS_CONTROL_ALLOW_ORIGIN)
        .map(|v| v.to_str().unwrap().to_string());
    (resp.status(), cors)
}

fn limited(trust_proxy: bool, burst: u32) -> Ctx {
    ctx_with(
        logits_for([0.9, 0.02, 0.02, 0.02, 0.02, 0.02]),
        Some(RateLimit {
            per_sec: 1,
            burst,
            trust_proxy,
        }),
    )
}

#[tokio::test]
async fn rate_limited_response_has_cors() {
    let c = limited(false, 2);
    for _ in 0..2 {
        let (status, _) = status_of(&c.app, health_req("9.9.9.9", None)).await;
        assert_eq!(status, StatusCode::OK);
    }
    let (status, cors) = status_of(&c.app, health_req("9.9.9.9", None)).await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(cors.as_deref(), Some(ORIGIN));
}

#[tokio::test]
async fn trust_proxy_limits_per_forwarded_ip() {
    let c = limited(true, 2);
    let expected = [
        ("1.1.1.1", StatusCode::OK),
        ("1.1.1.1", StatusCode::OK),
        ("2.2.2.2", StatusCode::OK),
        ("1.1.1.1", StatusCode::TOO_MANY_REQUESTS),
    ];
    for (ip, want) in expected {
        let (status, _) = status_of(&c.app, health_req("10.0.0.1", Some(ip))).await;
        assert_eq!(status, want, "forwarded ip {ip}");
    }
}

#[tokio::test]
async fn peer_ip_ignores_forwarded_header() {
    let c = limited(false, 2);
    let expected = [
        ("1.1.1.1", StatusCode::OK),
        ("2.2.2.2", StatusCode::OK),
        ("3.3.3.3", StatusCode::TOO_MANY_REQUESTS),
    ];
    for (ip, want) in expected {
        let (status, _) = status_of(&c.app, health_req("10.0.0.1", Some(ip))).await;
        assert_eq!(status, want, "forwarded ip {ip}");
    }
}
