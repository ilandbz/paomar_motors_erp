use laravel::http::NoContent;
use laravel::prelude::*;

use crate::support::auth::{AuthError, AuthUser, resolve_session, revoke_session};

pub async fn me(request: Request) -> laravel::Result<Json<AuthUser>> {
    let user = resolve_session(&request)
        .await?
        .ok_or(AuthError::Unauthorized("not authenticated"))?;

    Ok(Json(user))
}

pub async fn logout(request: Request) -> laravel::Result<NoContent> {
    revoke_session(&request).await?;

    Ok(NoContent)
}
