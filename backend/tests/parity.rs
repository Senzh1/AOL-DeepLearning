//! Rust vs Python (PIL + onnxruntime) parity and latency gate.
//! Tests skip when the model or reference data are missing.

use serde::Deserialize;
use std::path::{Path, PathBuf};
use std::time::Instant;
use waste_backend::classifier::{sha256_file, Classifier, OrtClassifier};
use waste_backend::decision::softmax;
use waste_backend::labels::Labels;
use waste_backend::preprocess::{load_image, preprocess};

const MAX_DP_SET_A: f32 = 0.02;
const MAX_DP_SET_B: f32 = 0.05;
const MIN_ARGMAX_AGREE_B: usize = 57;
const LATENCY_RUNS: usize = 20;
const MAX_AVG_LATENCY_MS: f64 = 500.0;

#[derive(Deserialize)]
struct Entry {
    path: String,
    #[allow(dead_code)]
    label: String,
    probs: Vec<f32>,
}

#[derive(Deserialize)]
struct Reference {
    model_sha256: String,
    set_a: Vec<Entry>,
    set_b: Vec<Entry>,
}

struct Fixture {
    root: PathBuf,
    labels: Labels,
    clf: OrtClassifier,
    reference: Reference,
}

fn setup() -> Option<Fixture> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let model_dir = root.join("ml/models/mnv3_v1");
    let model = model_dir.join("model.onnx");
    let fixture = root.join("backend/tests/fixtures/parity_reference.json");
    if !model.exists() || !fixture.exists() {
        eprintln!("SKIP: model.onnx or parity_reference.json missing");
        return None;
    }
    let reference: Reference =
        serde_json::from_slice(&std::fs::read(&fixture).unwrap()).expect("parse fixture");
    let first = reference.set_a.first().or(reference.set_b.first())?;
    if !root.join(&first.path).exists() {
        eprintln!("SKIP: reference images missing");
        return None;
    }
    assert_eq!(
        sha256_file(&model).unwrap(),
        reference.model_sha256,
        "model.onnx differs from the one used to build the fixture; regenerate it"
    );
    Some(Fixture {
        labels: Labels::load(&model_dir.join("labels.json")).unwrap(),
        clf: OrtClassifier::load(&model).unwrap(),
        root,
        reference,
    })
}

fn argmax(v: &[f32]) -> usize {
    v.iter()
        .enumerate()
        .max_by(|a, b| a.1.total_cmp(b.1))
        .map(|(i, _)| i)
        .unwrap()
}

fn rust_probs(fx: &Fixture, rel: &str) -> Vec<f32> {
    let bytes = std::fs::read(fx.root.join(rel)).unwrap();
    let img = load_image(&bytes).unwrap();
    softmax(&fx.clf.logits(&preprocess(&img, &fx.labels)).unwrap())
}

/// Returns (max delta over all images, argmax agreements).
fn compare(fx: &Fixture, set: &[Entry], print_table: bool) -> (f32, usize) {
    let (mut max_all, mut agree) = (0f32, 0usize);
    for e in set {
        let p = rust_probs(fx, &e.path);
        let dmax = p
            .iter()
            .zip(&e.probs)
            .map(|(a, b)| (a - b).abs())
            .fold(0f32, f32::max);
        let (ar, ap) = (argmax(&e.probs), argmax(&p));
        agree += (ar == ap) as usize;
        max_all = max_all.max(dmax);
        if print_table {
            println!("{:<75} dmax={:.5} ref={} rust={}", e.path, dmax, ar, ap);
        }
    }
    println!(
        "max dp = {max_all:.5}, argmax agree = {agree}/{}",
        set.len()
    );
    (max_all, agree)
}

#[test]
fn parity_set_a() {
    let Some(fx) = setup() else { return };
    let (max_dp, agree) = compare(&fx, &fx.reference.set_a, false);
    assert_eq!(agree, fx.reference.set_a.len(), "argmax mismatch on set A");
    assert!(max_dp <= MAX_DP_SET_A, "set A max dp {max_dp}");
}

#[test]
fn parity_set_b() {
    let Some(fx) = setup() else { return };
    let (max_dp, agree) = compare(&fx, &fx.reference.set_b, true);
    assert!(agree >= MIN_ARGMAX_AGREE_B, "set B argmax agree {agree}");
    assert!(max_dp <= MAX_DP_SET_B, "set B max dp {max_dp}");
}

#[test]
fn latency_under_500ms() {
    if cfg!(debug_assertions) {
        eprintln!("SKIP: latency is only meaningful with --release");
        return;
    }
    let Some(fx) = setup() else { return };
    let paths: Vec<&str> = fx.reference.set_b.iter().map(|e| e.path.as_str()).collect();
    let start = Instant::now();
    for i in 0..LATENCY_RUNS {
        rust_probs(&fx, paths[i % paths.len()]);
    }
    let avg_ms = start.elapsed().as_secs_f64() * 1000.0 / LATENCY_RUNS as f64;
    println!("average latency = {avg_ms:.1} ms over {LATENCY_RUNS} runs");
    assert!(avg_ms < MAX_AVG_LATENCY_MS, "avg latency {avg_ms} ms");
}
