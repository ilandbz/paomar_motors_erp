use laravel::db;
use laravel::prelude::*;
use serde_json::{Value, json};

pub async fn live() -> Json<Value> {
    Json(json!({ "status": "ok", "service": "paomar-backend-rust" }))
}

pub async fn ready() -> Response {
    match db::query!("SELECT 1").statement().await {
        Ok(_) => (
            StatusCode::OK,
            Json(json!({ "status": "ready", "database": "up" })),
        )
            .into_response(),
        Err(_) => (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(json!({ "status": "degraded", "database": "down" })),
        )
            .into_response(),
    }
}
