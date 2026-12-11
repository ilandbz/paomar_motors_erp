use std::fs;

use laravel::config::Env;

/// Reads a secret from a file path referenced by `file_env_key` (Docker Secrets `/run/secrets/*`
/// or systemd `LoadCredential` `%d/*`) before falling back to `env_key` for local development.
pub fn read_secret_or_env(env: &Env, env_key: &str, file_env_key: &str) -> Option<String> {
    if let Some(path) = env.get::<String>(file_env_key) {
        let trimmed = path.trim();
        if !trimmed.is_empty()
            && let Ok(content) = fs::read_to_string(trimmed)
        {
            let secret = content.trim();
            if !secret.is_empty() {
                return Some(secret.to_owned());
            }
        }
    }

    env.get::<String>(env_key)
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}
