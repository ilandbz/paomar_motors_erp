use std::env;
use std::fs;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("missing required configuration: set {env_key} or {file_env_key}")]
    Missing {
        env_key: &'static str,
        file_env_key: &'static str,
    },
    #[error("failed to read secret file '{path}': {source}")]
    SecretRead {
        path: String,
        #[source]
        source: std::io::Error,
    },
    #[error("invalid port value '{0}'")]
    InvalidPort(String),
}

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub host: String,
    pub port: u16,
    pub database_url: String,
}

impl AppConfig {
    pub fn from_env() -> Result<Self, ConfigError> {
        let host = env::var("BACKEND_HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
        let port_raw = env::var("BACKEND_PORT").unwrap_or_else(|_| "8080".to_string());
        let port = port_raw
            .parse::<u16>()
            .map_err(|_| ConfigError::InvalidPort(port_raw))?;

        let database_url = read_secret_or_env("DATABASE_URL", "DATABASE_URL_FILE")?;

        Ok(Self {
            host,
            port,
            database_url,
        })
    }
}

/// Reads a secret from a file path (Docker Secrets `/run/secrets/*` or systemd `LoadCredential` `%d/*`)
/// before falling back to a plain environment variable for local development.
pub fn read_secret_or_env(
    env_key: &'static str,
    file_env_key: &'static str,
) -> Result<String, ConfigError> {
    if let Ok(path) = env::var(file_env_key) {
        let trimmed_path = path.trim();
        if !trimmed_path.is_empty() {
            let content = fs::read_to_string(trimmed_path).map_err(|source| {
                ConfigError::SecretRead {
                    path: trimmed_path.to_string(),
                    source,
                }
            })?;
            return Ok(content.trim().to_string());
        }
    }

    env::var(env_key)
        .map(|v| v.trim().to_string())
        .ok()
        .filter(|v| !v.is_empty())
        .ok_or(ConfigError::Missing {
            env_key,
            file_env_key,
        })
}
