use std::path::PathBuf;
use std::str::FromStr;

use thiserror::Error;

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("{key}: invalid value {value:?}")]
    Invalid { key: &'static str, value: String },
    #[error("{key}: must satisfy 0.0 < x < 1.0, got {value}")]
    OutOfRange { key: &'static str, value: f32 },
}

#[derive(Debug, Clone, Copy)]
pub struct Thresholds {
    pub conf: f32,
    pub b3_alert: f32,
}

#[derive(Debug, Clone)]
pub struct Config {
    pub model_dir: PathBuf,
    pub data_dir: PathBuf,
    pub host: String,
    pub port: u16,
    pub thresholds: Thresholds,
    pub cors_origin: String,
}

fn parse<T: FromStr>(
    get: &impl Fn(&str) -> Option<String>,
    key: &'static str,
    default: &str,
) -> Result<T, ConfigError> {
    let value = get(key).unwrap_or_else(|| default.to_string());
    value
        .trim()
        .parse()
        .map_err(|_| ConfigError::Invalid { key, value })
}

fn threshold(
    get: &impl Fn(&str) -> Option<String>,
    key: &'static str,
    default: &str,
) -> Result<f32, ConfigError> {
    let value: f32 = parse(get, key, default)?;
    if value > 0.0 && value < 1.0 {
        Ok(value)
    } else {
        Err(ConfigError::OutOfRange { key, value })
    }
}

impl Config {
    pub fn from_lookup(get: impl Fn(&str) -> Option<String>) -> Result<Config, ConfigError> {
        let port: u16 = parse(&get, "PORT", "8080")?;
        if port == 0 {
            return Err(ConfigError::Invalid {
                key: "PORT",
                value: "0".into(),
            });
        }
        Ok(Config {
            model_dir: parse(&get, "MODEL_DIR", "../ml/models/mnv3_v1")?,
            data_dir: parse(&get, "DATA_DIR", "./data")?,
            host: parse(&get, "HOST", "127.0.0.1")?,
            port,
            thresholds: Thresholds {
                conf: threshold(&get, "CONF_THRESHOLD", "0.60")?,
                b3_alert: threshold(&get, "B3_ALERT", "0.30")?,
            },
            cors_origin: parse(&get, "CORS_ORIGIN", "http://localhost:3000")?,
        })
    }

    pub fn from_env() -> Result<Config, ConfigError> {
        Config::from_lookup(|k| std::env::var(k).ok())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn none(_: &str) -> Option<String> {
        None
    }

    fn with(k: &'static str, v: &'static str) -> impl Fn(&str) -> Option<String> {
        move |key| (key == k).then(|| v.to_string())
    }

    #[test]
    fn config_defaults() {
        let c = Config::from_lookup(none).unwrap();
        assert_eq!(c.port, 8080);
        assert_eq!(c.thresholds.conf, 0.60);
        assert_eq!(c.thresholds.b3_alert, 0.30);
        assert_eq!(c.model_dir, PathBuf::from("../ml/models/mnv3_v1"));
        assert_eq!(c.data_dir, PathBuf::from("./data"));
        assert_eq!(c.host, "127.0.0.1");
        assert_eq!(c.cors_origin, "http://localhost:3000");
    }

    #[test]
    fn config_rejects_bad_values() {
        assert!(Config::from_lookup(with("CONF_THRESHOLD", "1.5")).is_err());
        assert!(Config::from_lookup(with("CONF_THRESHOLD", "abc")).is_err());
        assert!(Config::from_lookup(with("PORT", "0")).is_err());
        assert!(Config::from_lookup(with("B3_ALERT", "0.0")).is_err());
        assert!(Config::from_lookup(with("B3_ALERT", "1.0")).is_err());
    }

    #[test]
    fn config_reads_overrides() {
        let c = Config::from_lookup(with("PORT", "9000")).unwrap();
        assert_eq!(c.port, 9000);
    }
}
