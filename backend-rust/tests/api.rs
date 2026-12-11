use laravel::testing::prelude::*;

#[laravel::test]
async fn health_live_reports_service_ok(app: Application) {
    app.get("/health/live")
        .await
        .assert_ok()
        .assert_json(json!({
            "status": "ok",
            "service": "paomar-backend-rust",
        }));
}

#[laravel::test]
async fn laravel_up_health_route_responds_ok(app: Application) {
    app.get("/up").await.assert_ok();
}

#[laravel::test]
async fn auth_me_requires_session_cookie(app: Application) {
    app.get("/api/v1/auth/me")
        .await
        .assert_unauthorized()
        .assert_json(json!({
            "error": "not authenticated",
            "message": "not authenticated",
        }));
}

#[laravel::test]
async fn pos_sale_rejects_unauthenticated_requests(app: Application) {
    app.post("/api/v1/sales/pos")
        .json(json!({}))
        .await
        .assert_unauthorized()
        .assert_json(json!({
            "error": "authentication required",
            "message": "authentication required",
        }));
}
