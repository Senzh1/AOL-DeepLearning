use std::collections::HashMap;
use std::path::Path;

use anyhow::{bail, Context};
use serde::Deserialize;

const VALID_CATEGORIES: [&str; 3] = ["Organik", "Anorganik", "B3"];

#[derive(Debug, Deserialize)]
pub struct Labels {
    pub classes: Vec<String>,
    pub category: HashMap<String, String>,
    pub mean: [f32; 3],
    pub std: [f32; 3],
    pub input_size: u32,
    pub resize: u32,
}

impl Labels {
    pub fn load(path: &Path) -> anyhow::Result<Labels> {
        let text =
            std::fs::read_to_string(path).with_context(|| format!("reading {}", path.display()))?;
        let labels: Labels =
            serde_json::from_str(&text).with_context(|| format!("parsing {}", path.display()))?;
        labels.validate()?;
        Ok(labels)
    }

    fn validate(&self) -> anyhow::Result<()> {
        for class in &self.classes {
            match self.category.get(class) {
                None => bail!("class {class:?} has no category entry"),
                Some(c) if !VALID_CATEGORIES.contains(&c.as_str()) => {
                    bail!("class {class:?} has invalid category {c:?}")
                }
                Some(_) => {}
            }
        }
        Ok(())
    }

    pub fn category_of(&self, kelas: &str) -> Option<&str> {
        self.category.get(kelas).map(String::as_str)
    }

    pub fn index_of(&self, kelas: &str) -> Option<usize> {
        self.classes.iter().position(|c| c == kelas)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn write_tmp(json: &str) -> tempfile::NamedTempFile {
        let mut f = tempfile::NamedTempFile::new().unwrap();
        f.write_all(json.as_bytes()).unwrap();
        f
    }

    #[test]
    fn labels_load_real_file() {
        let path = Path::new("../ml/models/mnv3_v1/labels.json");
        if !path.exists() {
            eprintln!("SKIP: labels.json not found");
            return;
        }
        let l = Labels::load(path).unwrap();
        assert_eq!(
            l.classes,
            ["organik", "plastik", "kertas", "logam", "kaca", "b3"]
        );
        assert_eq!(l.category_of("b3"), Some("B3"));
        assert_eq!(l.category_of("kaca"), Some("Anorganik"));
        assert_eq!(l.index_of("kertas"), Some(2));
        assert_eq!(l.index_of("x"), None);
        assert_eq!(l.input_size, 224);
        assert_eq!(l.resize, 256);
    }

    #[test]
    fn labels_rejects_inconsistent() {
        let missing = write_tmp(
            r#"{"classes":["a","b"],"category":{"a":"Organik"},"mean":[0,0,0],"std":[1,1,1],"input_size":224,"resize":256}"#,
        );
        assert!(Labels::load(missing.path()).is_err());
        let bad = write_tmp(
            r#"{"classes":["a"],"category":{"a":"Radioaktif"},"mean":[0,0,0],"std":[1,1,1],"input_size":224,"resize":256}"#,
        );
        assert!(Labels::load(bad.path()).is_err());
    }
}
