use axum::{
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::{PgPool, Row};
use uuid::Uuid;

use crate::auth::{resolve_session, revoke_session, AuthUser};
use crate::inventory::models::{
    InventoryError, IssueVoucherCommand, PosSaleCommand, SaleResult, SettleWorkOrderCommand,
    VoucherResult,
};
use crate::inventory::service::InventoryTransactionService;

#[derive(Clone)]
pub struct ApiState {
    pub pool: PgPool,
    pub inventory: InventoryTransactionService,
}

#[derive(Debug, Deserialize)]
pub struct OmniboxQuery {
    pub branch_id: Uuid,
    pub warehouse_id: Uuid,
    pub q: String,
}

#[derive(Debug, Serialize)]
pub struct OmniboxItem {
    pub catalog_item_id: Uuid,
    pub sku: String,
    pub oem_code: Option<String>,
    pub name: String,
    pub item_type: String,
    pub shelf_location: Option<String>,
    pub sale_price: Decimal,
    pub default_tax_affectation: String,
    pub physical_qty: Decimal,
    pub reserved_qty: Decimal,
    pub available_qty: Decimal,
}

pub fn build_router(state: ApiState) -> Router {
    Router::new()
        .route("/health/live", get(health_live))
        .route("/health/ready", get(health_ready))
        .route("/api/v1/auth/me", get(auth_me))
        .route("/api/v1/auth/logout", post(auth_logout))
        .route("/api/v1/inventory/search", get(search_omnibox))
        .route("/api/v1/sales/pos", post(create_pos_sale))
        .route("/api/v1/workshop/vouchers", post(issue_workshop_voucher))
        .route(
            "/api/v1/workshop/orders/{work_order_id}/settle",
            post(settle_work_order),
        )
        .with_state(state)
}

async fn require_auth_and_permission(
    pool: &PgPool,
    headers: &HeaderMap,
    permission: &str,
    check_csrf: bool,
) -> Result<AuthUser, ApiError> {
    let user = resolve_session(pool, headers)
        .await
        .map_err(InventoryError::from)?
        .ok_or(ApiError::Unauthorized("authentication required"))?;

    if check_csrf {
        let header_csrf = headers
            .get("x-csrf-token")
            .and_then(|v| v.to_str().ok())
            .map(str::trim)
            .unwrap_or("");
        if header_csrf.is_empty() || header_csrf != user.csrf_token {
            return Err(ApiError::Forbidden("invalid or missing X-CSRF-TOKEN"));
        }
    }

    if !user.has_permission(permission) {
        return Err(ApiError::Forbidden("insufficient RBAC permission"));
    }

    Ok(user)
}

async fn auth_me(
    State(state): State<ApiState>,
    headers: HeaderMap,
) -> Result<Json<AuthUser>, ApiError> {
    let user = resolve_session(&state.pool, &headers)
        .await
        .map_err(InventoryError::from)?
        .ok_or(ApiError::Unauthorized("not authenticated"))?;
    Ok(Json(user))
}

async fn auth_logout(
    State(state): State<ApiState>,
    headers: HeaderMap,
) -> Result<StatusCode, ApiError> {
    revoke_session(&state.pool, &headers)
        .await
        .map_err(InventoryError::from)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn health_live() -> Json<serde_json::Value> {
    Json(json!({ "status": "ok", "service": "paomar-backend-rust" }))
}

async fn health_ready(State(state): State<ApiState>) -> Response {
    match sqlx::query("SELECT 1").execute(&state.pool).await {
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

async fn search_omnibox(
    State(state): State<ApiState>,
    Query(params): Query<OmniboxQuery>,
) -> Result<Json<Vec<OmniboxItem>>, ApiError> {
    let pattern = format!("%{}%", params.q.trim());

    let rows = sqlx::query(
        r#"
        SELECT
            ci.id AS catalog_item_id,
            ci.sku,
            ci.oem_code,
            ci.name,
            ci.item_type,
            ci.shelf_location,
            ci.sale_price,
            ci.default_tax_affectation,
            COALESCE(sb.physical_qty, 0) AS physical_qty,
            COALESCE(sb.reserved_qty, 0) AS reserved_qty,
            COALESCE(sb.available_qty, 0) AS available_qty
        FROM catalog_items ci
        LEFT JOIN stock_balances sb
            ON sb.catalog_item_id = ci.id
           AND sb.branch_id = $1
           AND sb.warehouse_id = $2
        WHERE ci.is_active = TRUE
          AND (
              ci.sku ILIKE $3
              OR ci.oem_code ILIKE $3
              OR ci.name ILIKE $3
              OR ci.shelf_location ILIKE $3
          )
        ORDER BY ci.name ASC
        LIMIT 25
        "#,
    )
    .bind(params.branch_id)
    .bind(params.warehouse_id)
    .bind(pattern)
    .fetch_all(&state.pool)
    .await
    .map_err(InventoryError::from)?;

    let items = rows
        .into_iter()
        .map(|row| OmniboxItem {
            catalog_item_id: row.get("catalog_item_id"),
            sku: row.get("sku"),
            oem_code: row.get("oem_code"),
            name: row.get("name"),
            item_type: row.get("item_type"),
            shelf_location: row.get("shelf_location"),
            sale_price: row.get("sale_price"),
            default_tax_affectation: row.get("default_tax_affectation"),
            physical_qty: row.get("physical_qty"),
            reserved_qty: row.get("reserved_qty"),
            available_qty: row.get("available_qty"),
        })
        .collect();

    Ok(Json(items))
}

async fn create_pos_sale(
    State(state): State<ApiState>,
    headers: HeaderMap,
    Json(mut cmd): Json<PosSaleCommand>,
) -> Result<(StatusCode, Json<SaleResult>), ApiError> {
    let user = require_auth_and_permission(&state.pool, &headers, "pos.sell", true).await?;
    cmd.actor_user_id = Some(user.user_id);
    let result = state.inventory.execute_pos_sale(cmd).await?;
    Ok((StatusCode::CREATED, Json(result)))
}

async fn issue_workshop_voucher(
    State(state): State<ApiState>,
    headers: HeaderMap,
    Json(mut cmd): Json<IssueVoucherCommand>,
) -> Result<(StatusCode, Json<VoucherResult>), ApiError> {
    let user =
        require_auth_and_permission(&state.pool, &headers, "workshop.voucher.issue", true).await?;
    cmd.actor_user_id = Some(user.user_id);
    let result = state.inventory.issue_workshop_voucher(cmd).await?;
    Ok((StatusCode::CREATED, Json(result)))
}

async fn settle_work_order(
    State(state): State<ApiState>,
    headers: HeaderMap,
    Path(work_order_id): Path<Uuid>,
    Json(mut cmd): Json<SettleWorkOrderCommand>,
) -> Result<(StatusCode, Json<SaleResult>), ApiError> {
    let user =
        require_auth_and_permission(&state.pool, &headers, "workshop.order.settle", true).await?;
    cmd.work_order_id = work_order_id;
    cmd.actor_user_id = Some(user.user_id);
    let result = state.inventory.settle_work_order(cmd).await?;
    Ok((StatusCode::CREATED, Json(result)))
}

pub enum ApiError {
    Unauthorized(&'static str),
    Forbidden(&'static str),
    Inventory(InventoryError),
}

impl From<InventoryError> for ApiError {
    fn from(err: InventoryError) -> Self {
        Self::Inventory(err)
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            Self::Unauthorized(msg) => (StatusCode::UNAUTHORIZED, msg.to_string()),
            Self::Forbidden(msg) => (StatusCode::FORBIDDEN, msg.to_string()),
            Self::Inventory(err) => match err {
                InventoryError::EmptyLines
                | InventoryError::InvalidQuantity(_)
                | InventoryError::InvalidTaxCode(_) => (StatusCode::BAD_REQUEST, err.to_string()),
                InventoryError::StockNotFound(_)
                | InventoryError::WorkOrderNotBillable(_)
                | InventoryError::VoucherNotEligible(_) => (StatusCode::NOT_FOUND, err.to_string()),
                InventoryError::InsufficientStock { .. }
                | InventoryError::InsufficientReservedStock { .. } => {
                    (StatusCode::CONFLICT, err.to_string())
                }
                InventoryError::Database(_) => (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "internal database error".to_string(),
                ),
            },
        };

        (status, Json(json!({ "error": message }))).into_response()
    }
}
