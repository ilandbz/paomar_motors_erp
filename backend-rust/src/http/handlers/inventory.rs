use laravel::db;
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::str::Uuid;
use serde::Serialize;

#[laravel::query]
pub struct OmniboxQuery {
    pub branch_id: Uuid,
    pub warehouse_id: Uuid,
    #[default]
    pub q: String,
}

#[derive(Debug, Serialize, db::FromRow)]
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

pub async fn search(Query(params): Query<OmniboxQuery>) -> laravel::Result<Json<Vec<OmniboxItem>>> {
    let branch_id = params.branch_id;
    let warehouse_id = params.warehouse_id;
    let pattern = format!("%{}%", params.q.trim());

    let items = db::query!(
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
           AND sb.branch_id = {branch_id}
           AND sb.warehouse_id = {warehouse_id}
        WHERE ci.is_active = TRUE
          AND (
              ci.sku ILIKE {pattern}
              OR ci.oem_code ILIKE {pattern}
              OR ci.name ILIKE {pattern}
              OR ci.shelf_location ILIKE {pattern}
          )
        ORDER BY ci.name ASC
        LIMIT 25
        "#
    )
    .select_as::<OmniboxItem>()
    .await?;

    Ok(Json(items))
}
