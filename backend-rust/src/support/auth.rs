use laravel::db;
use laravel::errors::Status;
use laravel::prelude::*;
use laravel::str::Uuid;
use serde::Serialize;
use sha2::{Digest, Sha256};

pub const SESSION_COOKIE_NAME: &str = "paomar_session";
pub const CSRF_COOKIE_NAME: &str = "paomar_csrf";

#[derive(Debug, Clone, Serialize, db::FromRow)]
pub struct AuthUser {
    pub user_id: Uuid,
    pub branch_id: Uuid,
    pub username: String,
    pub role_code: String,
    pub csrf_token: String,
    #[db(json)]
    pub permissions: Vec<String>,
}

impl AuthUser {
    pub fn has_permission(&self, perm: &str) -> bool {
        self.permissions.iter().any(|p| p == perm)
    }
}

#[derive(Debug, thiserror::Error, Status)]
pub enum AuthError {
    #[error("{0}")]
    #[status(401)]
    Unauthorized(&'static str),

    #[error("{0}")]
    #[status(403)]
    Forbidden(&'static str),
}

pub fn hash_session_token(raw_token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(raw_token.as_bytes());
    hex::encode(hasher.finalize())
}

/// Resolves an active, non-expired, non-revoked session from the `HttpOnly` cookie
/// and loads the user's RBAC permissions in one query.
pub async fn resolve_session(request: &Request) -> laravel::Result<Option<AuthUser>> {
    let Some(raw_token) = request.cookie(SESSION_COOKIE_NAME) else {
        return Ok(None);
    };

    if raw_token.trim().is_empty() {
        return Ok(None);
    }

    let token_hash = hash_session_token(&raw_token);

    let user = db::query!(
        r#"
        SELECT
            u.id AS user_id,
            s.branch_id,
            u.username,
            r.code AS role_code,
            s.csrf_token,
            COALESCE(
                JSON_AGG(p.code) FILTER (WHERE p.code IS NOT NULL),
                '[]'::json
            ) AS permissions
        FROM user_sessions s
        JOIN users u ON u.id = s.user_id
        JOIN roles r ON r.id = u.role_id
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
        LEFT JOIN permissions p ON p.id = rp.permission_id
        WHERE s.token_hash = {token_hash}
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
          AND u.is_active = TRUE
        GROUP BY u.id, s.branch_id, u.username, r.code, s.csrf_token
        "#
    )
    .select_one_as::<AuthUser>()
    .await?;

    Ok(user)
}

pub async fn revoke_session(request: &Request) -> laravel::Result<()> {
    if let Some(raw_token) = request.cookie(SESSION_COOKIE_NAME)
        && !raw_token.trim().is_empty()
    {
        let token_hash = hash_session_token(&raw_token);
        db::query!("UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = {token_hash}")
            .update()
            .await?;
    }

    Ok(())
}

pub async fn require_auth_and_permission(
    request: &Request,
    permission: &str,
    check_csrf: bool,
) -> laravel::Result<AuthUser> {
    let user = resolve_session(request)
        .await?
        .ok_or(AuthError::Unauthorized("authentication required"))?;

    if check_csrf {
        let header_csrf = request.header("x-csrf-token").map(str::trim).unwrap_or("");
        if header_csrf.is_empty() || header_csrf != user.csrf_token {
            return Err(AuthError::Forbidden("invalid or missing X-CSRF-TOKEN").into());
        }
    }

    if !user.has_permission(permission) {
        return Err(AuthError::Forbidden("insufficient RBAC permission").into());
    }

    Ok(user)
}
