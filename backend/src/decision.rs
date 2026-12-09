use anyhow::{bail, Context};
use serde::Serialize;

use crate::config::Thresholds;
use crate::labels::Labels;

pub const B3_CLASS: &str = "b3";

#[derive(Debug, Clone, Serialize)]
pub struct Decision {
    pub kelas: String,
    pub kategori: String,
    pub confidence: f32,
    pub probabilitas: Vec<(String, f32)>,
    pub perlu_konfirmasi: bool,
    pub peringatan_b3: bool,
}

pub fn instruksi_b3() -> &'static str {
    "Jangan dicampur dengan sampah lain. Masukkan ke wadah B3 khusus, contoh: baterai, lampu, elektronik."
}

pub fn softmax(logits: &[f32]) -> Vec<f32> {
    let max = logits.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    let exps: Vec<f32> = logits.iter().map(|&x| (x - max).exp()).collect();
    let sum: f32 = exps.iter().sum();
    exps.into_iter().map(|e| e / sum).collect()
}

pub fn decide(logits: &[f32], labels: &Labels, t: Thresholds) -> anyhow::Result<Decision> {
    if logits.len() != labels.classes.len() {
        bail!(
            "expected {} logits, got {}",
            labels.classes.len(),
            logits.len()
        );
    }
    if logits.iter().any(|x| !x.is_finite()) {
        bail!("logits contain non-finite values");
    }
    let b3_index = labels
        .index_of(B3_CLASS)
        .context("class \"b3\" missing from labels")?;

    let probs = softmax(logits);
    let top_index = probs
        .iter()
        .enumerate()
        .fold(0, |best, (i, &p)| if p > probs[best] { i } else { best });
    let kelas = labels.classes[top_index].clone();
    let kategori = labels
        .category_of(&kelas)
        .with_context(|| format!("class {kelas:?} has no category"))?
        .to_string();

    let confidence = probs[top_index];
    let peringatan_b3 = probs[b3_index] >= t.b3_alert && kelas != B3_CLASS;
    let perlu_konfirmasi = confidence < t.conf || peringatan_b3;
    let probabilitas = labels.classes.iter().cloned().zip(probs).collect();

    Ok(Decision {
        kelas,
        kategori,
        confidence,
        probabilitas,
        perlu_konfirmasi,
        peringatan_b3,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn labels() -> Labels {
        let classes = ["organik", "plastik", "kertas", "logam", "kaca", "b3"];
        let categories = [
            ("organik", "Organik"),
            ("plastik", "Anorganik"),
            ("kertas", "Anorganik"),
            ("logam", "Anorganik"),
            ("kaca", "Anorganik"),
            ("b3", "B3"),
        ];
        Labels {
            classes: classes.iter().map(|s| s.to_string()).collect(),
            category: categories
                .iter()
                .map(|(k, v)| (k.to_string(), v.to_string()))
                .collect::<HashMap<_, _>>(),
            mean: [0.0; 3],
            std: [1.0; 3],
            input_size: 224,
            resize: 256,
        }
    }

    fn thresholds() -> Thresholds {
        Thresholds {
            conf: 0.60,
            b3_alert: 0.30,
        }
    }

    /// Probabilities: class `idx` gets `p`, the other five share the rest evenly.
    fn probs_with(idx: usize, p: f32) -> Vec<f32> {
        let rest = (1.0 - p) / 5.0;
        (0..6).map(|i| if i == idx { p } else { rest }).collect()
    }

    fn logits_of(probs: &[f32]) -> Vec<f32> {
        probs.iter().map(|p| p.ln()).collect()
    }

    #[test]
    fn softmax_sums_to_one_and_stable() {
        let out = softmax(&[1000.0, 1000.0, 0.0, 0.0, 0.0, 0.0]);
        assert!(out.iter().all(|p| p.is_finite()));
        let sum: f32 = out.iter().sum();
        assert!((sum - 1.0).abs() < 1e-6);
        assert!((out[0] - 0.5).abs() < 1e-6);
    }

    #[test]
    fn confident_plastic() {
        let d = decide(&logits_of(&probs_with(1, 0.93)), &labels(), thresholds()).unwrap();
        assert_eq!(d.kelas, "plastik");
        assert_eq!(d.kategori, "Anorganik");
        assert!(!d.perlu_konfirmasi);
        assert!(!d.peringatan_b3);
        assert_eq!(d.probabilitas.len(), 6);
        assert_eq!(d.probabilitas[1].0, "plastik");
    }

    #[test]
    fn low_confidence_needs_confirmation() {
        let d = decide(&logits_of(&probs_with(2, 0.55)), &labels(), thresholds()).unwrap();
        assert_eq!(d.kelas, "kertas");
        assert!(d.perlu_konfirmasi);
        assert!(!d.peringatan_b3);
    }

    #[test]
    fn threshold_boundary() {
        let logits = logits_of(&probs_with(0, 0.60));
        let top = softmax(&logits).into_iter().fold(f32::MIN, f32::max);
        assert!((top - 0.60).abs() < 1e-5);
        // Floating point may yield 0.59999996 instead of 0.6; use the exact top
        // probability these logits produce so the boundary is tested precisely.
        let t = Thresholds {
            conf: top,
            b3_alert: 0.30,
        };
        let d = decide(&logits, &labels(), t).unwrap();
        assert_eq!(d.confidence, top);
        assert!(!d.perlu_konfirmasi);
    }

    #[test]
    fn b3_alert_when_not_top() {
        // kaca 0.65, b3 0.30, the remaining 0.05 shared by the other four classes.
        // ln(0.30) in f32 can soften to 0.29999998, so use the b3 probability these
        // logits actually produce as the alert threshold (same approach as threshold_boundary).
        let logits = logits_of(&[0.0125, 0.0125, 0.0125, 0.0125, 0.65, 0.30]);
        let p_b3 = softmax(&logits)[5];
        let t = Thresholds {
            conf: 0.60,
            b3_alert: p_b3,
        };
        let d = decide(&logits, &labels(), t).unwrap();
        assert_eq!(d.kelas, "kaca");
        assert!(d.peringatan_b3);
        assert!(d.perlu_konfirmasi);
    }

    #[test]
    fn b3_top_no_alert() {
        let d = decide(&logits_of(&probs_with(5, 0.9)), &labels(), thresholds()).unwrap();
        assert_eq!(d.kelas, "b3");
        assert_eq!(d.kategori, "B3");
        assert!(!d.peringatan_b3);
    }

    #[test]
    fn wrong_logit_length_errors() {
        assert!(decide(&[0.0; 5], &labels(), thresholds()).is_err());
    }

    #[test]
    fn missing_b3_class_errors() {
        let mut l = labels();
        l.classes[5] = "lain".to_string();
        assert!(decide(&logits_of(&probs_with(1, 0.93)), &l, thresholds()).is_err());
    }

    #[test]
    fn non_finite_logits_error() {
        let mut logits = logits_of(&probs_with(1, 0.93));
        logits[3] = f32::NAN;
        assert!(decide(&logits, &labels(), thresholds()).is_err());
    }

    #[test]
    fn missing_category_errors() {
        let mut l = labels();
        l.category.remove("plastik");
        assert!(decide(&logits_of(&probs_with(1, 0.93)), &l, thresholds()).is_err());
    }
}
