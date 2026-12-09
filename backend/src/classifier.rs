//! ONNX Runtime classifier wrapper.

use std::fs::File;
use std::io::Read;
use std::path::Path;
use std::sync::{Mutex, OnceLock};

use anyhow::{anyhow, bail, Context};
use ort::environment::Environment;
use ort::session::Session;
use ort::value::TensorRef;
use sha2::{Digest, Sha256};

pub const MODEL_VERSION: &str = "mnv3_v1";

const INPUT_LEN: usize = 3 * 224 * 224;
const INPUT_SHAPE: [usize; 4] = [1, 3, 224, 224];
const OUTPUT_NAME: &str = "logits";
const HASH_BUF_BYTES: usize = 64 * 1024;

/// ort allows one environment per process; share it across all classifiers.
fn environment() -> anyhow::Result<&'static Environment> {
    static ENV: OnceLock<Result<Environment, String>> = OnceLock::new();
    ENV.get_or_init(|| {
        ort::init()
            .with_name("waste_backend")
            .build()
            .map_err(|e| e.to_string())
    })
    .as_ref()
    .map_err(|e| anyhow!("init onnx runtime environment: {e}"))
}

pub trait Classifier: Send + Sync {
    /// Raw logits for a single image of `3*224*224` floats.
    fn logits(&self, input: &[f32]) -> anyhow::Result<Vec<f32>>;
}

pub struct OrtClassifier {
    session: Mutex<Session>,
}

impl OrtClassifier {
    pub fn load(model_path: &Path) -> anyhow::Result<OrtClassifier> {
        let session = Session::builder(environment()?)
            .map_err(|e| anyhow!("ort session builder: {e}"))?
            .commit_from_file(model_path)
            .map_err(|e| anyhow!("load model {}: {e}", model_path.display()))?;
        Ok(OrtClassifier {
            session: Mutex::new(session),
        })
    }
}

impl Classifier for OrtClassifier {
    fn logits(&self, input: &[f32]) -> anyhow::Result<Vec<f32>> {
        if input.len() != INPUT_LEN {
            bail!("expected {INPUT_LEN} input values, got {}", input.len());
        }
        let tensor = TensorRef::from_array_view((INPUT_SHAPE, input))
            .map_err(|e| anyhow!("build input tensor: {e}"))?;
        let mut session = self
            .session
            .lock()
            .map_err(|_| anyhow!("classifier session lock poisoned"))?;
        let outputs = session
            .run(ort::inputs![tensor])
            .map_err(|e| anyhow!("onnx run: {e}"))?;
        let (shape, data) = outputs
            .get(OUTPUT_NAME)
            .ok_or_else(|| anyhow!("model has no output `{OUTPUT_NAME}`"))?
            .try_extract_tensor::<f32>()
            .map_err(|e| anyhow!("extract `{OUTPUT_NAME}`: {e}"))?;
        let expected: i64 = shape.iter().product();
        if expected < 0 || expected as usize != data.len() {
            bail!(
                "output shape {shape:?} does not match {} values",
                data.len()
            );
        }
        Ok(data.to_vec())
    }
}

/// Streams the file and returns its lowercase hex SHA-256.
pub fn sha256_file(path: &Path) -> anyhow::Result<String> {
    let mut file = File::open(path).with_context(|| format!("open {}", path.display()))?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; HASH_BUF_BYTES];
    loop {
        let n = file
            .read(&mut buf)
            .with_context(|| format!("read {}", path.display()))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hasher
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect())
}

pub fn missing_model_message(model_dir: &Path) -> String {
    format!(
        "Model not found in {}. Download it with: gh release download model-mnv3-v1 -R Senzh1/AOL-DeepLearning -D ml/models/mnv3_v1",
        model_dir.display()
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    const MODEL: &str = "../ml/models/mnv3_v1/model.onnx";

    #[test]
    fn sha256_matches_model_card() {
        let p = Path::new(MODEL);
        if !p.exists() {
            eprintln!("SKIP: model missing");
            return;
        }
        assert_eq!(
            sha256_file(p).unwrap(),
            "379ea1cbcfee2b76cb5a66fb80a4547e18294ef1fce8680fce729487c1d6c4eb"
        );
    }

    #[test]
    fn ort_returns_six_finite_logits() {
        let p = Path::new(MODEL);
        if !p.exists() {
            eprintln!("SKIP: model missing");
            return;
        }
        let c = OrtClassifier::load(p).unwrap();
        let out = c.logits(&vec![0.0; 3 * 224 * 224]).unwrap();
        assert_eq!(out.len(), 6);
        assert!(out.iter().all(|v| v.is_finite()));
    }

    #[test]
    fn wrong_input_length_errors() {
        let p = Path::new(MODEL);
        if !p.exists() {
            eprintln!("SKIP: model missing");
            return;
        }
        let c = OrtClassifier::load(p).unwrap();
        assert!(c.logits(&[0.0; 10]).is_err());
    }

    #[test]
    fn load_missing_model_errors() {
        assert!(OrtClassifier::load(Path::new("nonexistent.onnx")).is_err());
    }

    #[test]
    fn missing_model_message_mentions_gh() {
        let m = missing_model_message(Path::new("ml/models/mnv3_v1"));
        assert!(m.contains(
            "gh release download model-mnv3-v1 -R Senzh1/AOL-DeepLearning -D ml/models/mnv3_v1"
        ));
    }

    #[test]
    fn classifier_is_send_sync() {
        fn assert_ss<T: Send + Sync>() {}
        assert_ss::<OrtClassifier>();
    }
}
