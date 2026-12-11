use laravel::Application;
use laravel::foundation::ApplicationBuilder;
use laravel::prelude::*;
use serde_json::json;

use crate::routes;
use crate::support::auth::AuthError;
use crate::support::inventory::InventoryError;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_routing(|routing, _| {
            routing
                .api(routes::api::routes)
                .api_prefix("/api/v1")
                .routes(routes::health::routes)
                .health("/up");
        })
        .with_errors(|errors, _| {
            errors.render(|error: &AuthError, _request, status| {
                let message = error.to_string();
                Some(
                    (status, Json(json!({ "error": message, "message": message }))).into_response(),
                )
            });

            errors.render(|error: &InventoryError, _request, status| {
                let message = match error {
                    InventoryError::Database(_) => "internal database error".to_owned(),
                    other => other.to_string(),
                };
                Some(
                    (status, Json(json!({ "error": message, "message": message }))).into_response(),
                )
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
