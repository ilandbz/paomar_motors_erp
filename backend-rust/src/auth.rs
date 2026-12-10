use axum::http::HeaderMap;
use serde::Serialize;
use sha2::{Digest, Sha256};
use sqlx::{PgPool, Row};
use uuid::Uuid;

pub const SESSION_COOKIE_NAME: &str = "paomar_session";
pub const CSRF_COOKIE_NAME: &str = "paomar_csrf";

#[derive(Debug, Clone, Serialize)]
pub struct AuthUser {
    pub user_id: Uuid,
    pub branch_id: Uuid,
    pub username: String,
    pub role_code: String,
    pub csrf_token: String,
    pub permissions: Vec<String>,
}

impl AuthUser {
    pub fn has_permission(&self, perm: &str) -> bool {
        self.permissions.iter().any(|p| p == perm)
    }
}

pub fn hash_session_token(raw_token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(raw_token.as_bytes());
    hex::encode(hasher.finalize())
}

pub fn extract_cookie(headers: &HeaderMap, name: &str) -> Option<String> {
    let cookie_header = headers.get("cookie")?.to_str().ok()?;
    for part in cookie_header.split(';') {
        let mut kv = part.trim().splitn(2, '=');
        if let (Some(k), Some(v)) = (kv.next(), kv.next()) {
            if k == name && !v.is_empty() {
                return Some(v.to_string());
            }
        }
    }
    None
}

/// Resolves an active, non-expired, non-revoked session from the `HttpOnly` cookie
/// and loads the user's RBAC permissions in one query.
pub async fn resolve_session(
    pool: &PgPool,
    headers: &HeaderMap,
) -> Result<Option<AuthUser>, sqlx::Error> {
    let Some(raw_token) = extract_cookie(headers, SESSION_COOKIE_NAME) else {
        return Ok(None);
    };
    let token_hash = hash_session_token(&raw_token);

    let row = sqlx::query(
        r#"
        SELECT
            u.id AS user_id,
            s.branch_id,
            u.username,
            r.code AS role_code,
            s.csrf_token,
            COALESCE(
                ARRAY_AGG(p.code) FILTER (WHERE p.code IS NOT NULL),
                '{}'::VARCHAR[]
            ) AS permissions
        FROM user_sessions s
        JOIN users u ON u.id = s.user_id
        JOIN roles r ON r.id = u.role_id
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
        LEFT JOIN permissions p ON p.id = rp.permission_id
        WHERE s.token_hash = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
          AND u.is_active = TRUE
        GROUP BY u.id, s.branch_id, u.username, r.code, s.csrf_token
        "#,
    )
    .bind(token_hash)
    .fetch_optional(pool)
    .await?;

    Ok(row.map(|r| AuthUser {
        user_id: r.get("user_id"),
        branch_id: r.get("branch_id"),
        username: r.get("username"),
        role_code: r.get("role_code"),
        csrf_token: r.get("csrf_token"),
        permissions: r.get("permissions"),
    }))
}

pub async fn revoke_session(pool: &PgPool, headers: &HeaderMap) -> Result<(), sqlx::Error> {
    if let Some(raw_token) = extract_cookie(headers, SESSION_COOKIE_NAME) {
        let token_hash = hash_session_token(&raw_token);
        sqlx::query("UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1")
            .bind(token_hash)
            .execute(pool)
            .await?;
    }
    Ok(())
}
