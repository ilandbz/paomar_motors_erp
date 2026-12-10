use rust_decimal::Decimal;
use serde_json::json;
use sqlx::{PgPool, Postgres, Row, Transaction};
use uuid::Uuid;

use crate::inventory::models::{
    InventoryError, IssueVoucherCommand, PosSaleCommand, SaleResult, SettleWorkOrderCommand,
    TaxAffectation, VoucherResult,
};
use crate::inventory::tax::{compute_line_tax, DocumentTotals, DEFAULT_IGV_RATE};
use crate::outbox::{enqueue_outbox_event, OutboxEventInput};

#[derive(Debug, Clone)]
struct LockedStock {
    id: Uuid,
    physical_qty: Decimal,
    reserved_qty: Decimal,
    available_qty: Decimal,
    avg_unit_cost: Decimal,
}

#[derive(Debug, Clone)]
pub struct InventoryTransactionService {
    pool: PgPool,
}

impl InventoryTransactionService {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    /// Executes a POS sale atomically:
    /// locks stock rows (`FOR UPDATE`) in deterministic order, deducts physical stock,
    /// writes immutable kardex entries, creates sale + electronic document, and enqueues outbox + `pg_notify`.
    pub async fn execute_pos_sale(&self, cmd: PosSaleCommand) -> Result<SaleResult, InventoryError> {
        if cmd.lines.is_empty() {
            return Err(InventoryError::EmptyLines);
        }

        let mut tx = self.pool.begin().await?;
        let sale_id = Uuid::now_v7();
        let edoc_id = Uuid::now_v7();

        // Deterministic sort by catalog_item_id prevents deadlocks under concurrent POS checkouts.
        let mut lines = cmd.lines;
        lines.sort_by_key(|l| l.catalog_item_id);

        let mut totals = DocumentTotals::default();
        let mut prepared_items = Vec::with_capacity(lines.len());

        for line in &lines {
            if line.qty <= Decimal::ZERO {
                return Err(InventoryError::InvalidQuantity(line.qty));
            }

            let unit_cost = if line.is_service {
                Decimal::ZERO
            } else {
                let stock = lock_stock_balance(
                    &mut tx,
                    cmd.branch_id,
                    cmd.warehouse_id,
                    line.catalog_item_id,
                )
                .await?;

                if stock.available_qty < line.qty {
                    return Err(InventoryError::InsufficientStock {
                        item_id: line.catalog_item_id,
                        available: stock.available_qty,
                        requested: line.qty,
                    });
                }

                let new_physical = stock.physical_qty - line.qty;
                update_stock_balance(&mut tx, stock.id, new_physical, stock.reserved_qty).await?;
                insert_kardex_movement(
                    &mut tx,
                    cmd.branch_id,
                    cmd.warehouse_id,
                    line.catalog_item_id,
                    "POS_SALE_OUT",
                    -line.qty,
                    stock.physical_qty,
                    new_physical,
                    stock.avg_unit_cost,
                    "SALE",
                    sale_id,
                    cmd.actor_user_id,
                )
                .await?;

                stock.avg_unit_cost
            };

            let breakdown =
                compute_line_tax(line.qty, line.unit_price, line.tax_affectation, DEFAULT_IGV_RATE);
            totals.accumulate(line.tax_affectation, breakdown);
            prepared_items.push((line, unit_cost, breakdown));
        }

        sqlx::query(
            r#"
            INSERT INTO sales (
                id, branch_id, warehouse_id, work_order_id, sale_origin,
                customer_doc_type, customer_doc_number, customer_name,
                subtotal_gravado, subtotal_exonerado, subtotal_inafecto,
                igv_total, grand_total, idempotency_key, created_by
            )
            VALUES ($1, $2, $3, NULL, 'POS', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
            "#,
        )
        .bind(sale_id)
        .bind(cmd.branch_id)
        .bind(cmd.warehouse_id)
        .bind(&cmd.customer_doc_type)
        .bind(&cmd.customer_doc_number)
        .bind(&cmd.customer_name)
        .bind(totals.subtotal_gravado)
        .bind(totals.subtotal_exonerado)
        .bind(totals.subtotal_inafecto)
        .bind(totals.igv_total)
        .bind(totals.grand_total)
        .bind(&cmd.idempotency_key)
        .bind(cmd.actor_user_id)
        .execute(&mut *tx)
        .await?;

        for (line, unit_cost, breakdown) in prepared_items {
            sqlx::query(
                r#"
                INSERT INTO sale_items (
                    id, sale_id, branch_id, warehouse_id, catalog_item_id,
                    work_order_item_id, description, qty, unit_price, unit_cost,
                    tax_affectation_code, igv_rate, igv_amount, line_total,
                    stock_deducted_via_voucher
                )
                VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, $9, $10, $11, $12, $13, FALSE)
                "#,
            )
            .bind(Uuid::now_v7())
            .bind(sale_id)
            .bind(cmd.branch_id)
            .bind(cmd.warehouse_id)
            .bind(line.catalog_item_id)
            .bind(&line.description)
            .bind(line.qty)
            .bind(line.unit_price)
            .bind(unit_cost)
            .bind(line.tax_affectation.code())
            .bind(breakdown.igv_rate)
            .bind(breakdown.igv_amount)
            .bind(breakdown.line_total)
            .execute(&mut *tx)
            .await?;
        }

        let edoc_status = if cmd.document_type == "NV" {
            "DRAFT"
        } else {
            "QUEUED"
        };

        sqlx::query(
            r#"
            INSERT INTO electronic_documents (
                id, branch_id, sale_id, document_type, series, correlative, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            "#,
        )
        .bind(edoc_id)
        .bind(cmd.branch_id)
        .bind(sale_id)
        .bind(&cmd.document_type)
        .bind(&cmd.series)
        .bind(cmd.correlative)
        .bind(edoc_status)
        .execute(&mut *tx)
        .await?;

        let outbox_event_id = enqueue_outbox_event(
            &mut tx,
            OutboxEventInput {
                branch_id: cmd.branch_id,
                aggregate_type: "SALE",
                aggregate_id: sale_id,
                event_type: "SALE_COMPLETED",
                payload: json!({
                    "sale_id": sale_id,
                    "electronic_document_id": edoc_id,
                    "document_type": cmd.document_type,
                    "series": cmd.series,
                    "correlative": cmd.correlative,
                    "grand_total": totals.grand_total.to_string(),
                }),
                idempotency_key: &format!("sale:{}:completed", cmd.idempotency_key),
            },
        )
        .await?;

        tx.commit().await?;

        Ok(SaleResult {
            sale_id,
            electronic_document_id: edoc_id,
            outbox_event_id,
            grand_total: totals.grand_total,
        })
    }

    /// Flow B (`IMMEDIATE_VOUCHER`): Issues an immediate workshop consumption voucher for bulk lubricants/consumables.
    /// Deducts `physical_qty` right away and flags `stock_already_deducted = TRUE` to guarantee zero double-deduction at OT billing.
    pub async fn issue_workshop_voucher(
        &self,
        cmd: IssueVoucherCommand,
    ) -> Result<VoucherResult, InventoryError> {
        let mut tx = self.pool.begin().await?;

        let row = sqlx::query(
            r#"
            SELECT catalog_item_id, qty, dispatch_mode, customer_supplied, stock_already_deducted
            FROM work_order_items
            WHERE id = $1 AND work_order_id = $2 AND branch_id = $3 AND warehouse_id = $4
            FOR UPDATE
            "#,
        )
        .bind(cmd.work_order_item_id)
        .bind(cmd.work_order_id)
        .bind(cmd.branch_id)
        .bind(cmd.warehouse_id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(InventoryError::VoucherNotEligible(cmd.work_order_item_id))?;

        let catalog_item_id: Uuid = row.get("catalog_item_id");
        let qty: Decimal = row.get("qty");
        let dispatch_mode: String = row.get("dispatch_mode");
        let customer_supplied: bool = row.get("customer_supplied");
        let stock_already_deducted: bool = row.get("stock_already_deducted");

        if dispatch_mode != "IMMEDIATE_VOUCHER" || customer_supplied || stock_already_deducted {
            return Err(InventoryError::VoucherNotEligible(cmd.work_order_item_id));
        }

        let stock =
            lock_stock_balance(&mut tx, cmd.branch_id, cmd.warehouse_id, catalog_item_id).await?;
        if stock.available_qty < qty {
            return Err(InventoryError::InsufficientStock {
                item_id: catalog_item_id,
                available: stock.available_qty,
                requested: qty,
            });
        }

        let voucher_id = Uuid::now_v7();
        let new_physical = stock.physical_qty - qty;

        update_stock_balance(&mut tx, stock.id, new_physical, stock.reserved_qty).await?;
        insert_kardex_movement(
            &mut tx,
            cmd.branch_id,
            cmd.warehouse_id,
            catalog_item_id,
            "WORKSHOP_VOUCHER_OUT",
            -qty,
            stock.physical_qty,
            new_physical,
            stock.avg_unit_cost,
            "WORKSHOP_VOUCHER",
            voucher_id,
            cmd.actor_user_id,
        )
        .await?;

        sqlx::query(
            r#"
            UPDATE work_order_items
            SET stock_already_deducted = TRUE, updated_at = NOW()
            WHERE id = $1
            "#,
        )
        .bind(cmd.work_order_item_id)
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            r#"
            INSERT INTO workshop_vouchers (
                id, branch_id, warehouse_id, work_order_id, work_order_item_id,
                voucher_number, catalog_item_id, qty, issued_by, received_by_name
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            "#,
        )
        .bind(voucher_id)
        .bind(cmd.branch_id)
        .bind(cmd.warehouse_id)
        .bind(cmd.work_order_id)
        .bind(cmd.work_order_item_id)
        .bind(&cmd.voucher_number)
        .bind(catalog_item_id)
        .bind(qty)
        .bind(cmd.actor_user_id)
        .bind(&cmd.received_by_name)
        .execute(&mut *tx)
        .await?;

        let outbox_event_id = enqueue_outbox_event(
            &mut tx,
            OutboxEventInput {
                branch_id: cmd.branch_id,
                aggregate_type: "WORKSHOP_VOUCHER",
                aggregate_id: voucher_id,
                event_type: "WORKSHOP_VOUCHER_ISSUED",
                payload: json!({
                    "voucher_id": voucher_id,
                    "work_order_id": cmd.work_order_id,
                    "catalog_item_id": catalog_item_id,
                    "qty": qty.to_string(),
                }),
                idempotency_key: &format!("voucher:{}:issued", voucher_id),
            },
        )
        .await?;

        tx.commit().await?;

        Ok(VoucherResult {
            voucher_id,
            outbox_event_id,
            balance_after: new_physical,
        })
    }

    /// Settles and bills a Workshop Order (OT) atomically with mixed-flow protection:
    /// - `customer_supplied = TRUE`: omitted from inventory and billing.
    /// - `stock_already_deducted = TRUE` (Flow B): billed without deducting stock again.
    /// - `stock_reserved = TRUE` (Flow A): decrements BOTH `physical_qty` and `reserved_qty` together.
    pub async fn settle_work_order(
        &self,
        cmd: SettleWorkOrderCommand,
    ) -> Result<SaleResult, InventoryError> {
        let mut tx = self.pool.begin().await?;

        let wo_row = sqlx::query(
            r#"
            SELECT status, customer_doc_type, customer_doc_number, customer_name
            FROM work_orders
            WHERE id = $1 AND branch_id = $2 AND warehouse_id = $3
            FOR UPDATE
            "#,
        )
        .bind(cmd.work_order_id)
        .bind(cmd.branch_id)
        .bind(cmd.warehouse_id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(InventoryError::WorkOrderNotBillable(cmd.work_order_id))?;

        let wo_status: String = wo_row.get("status");
        if wo_status == "BILLED" || wo_status == "CANCELLED" {
            return Err(InventoryError::WorkOrderNotBillable(cmd.work_order_id));
        }

        let customer_doc_type: String = wo_row.get("customer_doc_type");
        let customer_doc_number: String = wo_row.get("customer_doc_number");
        let customer_name: String = wo_row.get("customer_name");

        let item_rows = sqlx::query(
            r#"
            SELECT
                woi.id, woi.catalog_item_id, woi.description, woi.qty, woi.unit_price,
                woi.tax_affectation_code, woi.customer_supplied, woi.stock_reserved,
                woi.stock_already_deducted, ci.item_type
            FROM work_order_items woi
            JOIN catalog_items ci ON ci.id = woi.catalog_item_id
            WHERE woi.work_order_id = $1
            ORDER BY woi.catalog_item_id ASC
            FOR UPDATE OF woi
            "#,
        )
        .bind(cmd.work_order_id)
        .fetch_all(&mut *tx)
        .await?;

        let sale_id = Uuid::now_v7();
        let edoc_id = Uuid::now_v7();
        let mut totals = DocumentTotals::default();
        let mut billed_items = Vec::new();

        for row in item_rows {
            let customer_supplied: bool = row.get("customer_supplied");
            if customer_supplied {
                continue;
            }

            let woi_id: Uuid = row.get("id");
            let catalog_item_id: Uuid = row.get("catalog_item_id");
            let description: String = row.get("description");
            let qty: Decimal = row.get("qty");
            let unit_price: Decimal = row.get("unit_price");
            let tax_code: String = row.get("tax_affectation_code");
            let stock_reserved: bool = row.get("stock_reserved");
            let stock_already_deducted: bool = row.get("stock_already_deducted");
            let item_type: String = row.get("item_type");

            let affectation = TaxAffectation::from_code(&tax_code)?;
            let breakdown = compute_line_tax(qty, unit_price, affectation, DEFAULT_IGV_RATE);
            totals.accumulate(affectation, breakdown);

            let unit_cost = if item_type == "SERVICE" || stock_already_deducted {
                // Zero double-deduction: voucher already deducted physical stock.
                Decimal::ZERO
            } else {
                let stock =
                    lock_stock_balance(&mut tx, cmd.branch_id, cmd.warehouse_id, catalog_item_id)
                        .await?;

                let (new_physical, new_reserved) = if stock_reserved {
                    if stock.reserved_qty < qty {
                        return Err(InventoryError::InsufficientReservedStock {
                            item_id: catalog_item_id,
                            reserved: stock.reserved_qty,
                            requested: qty,
                        });
                    }
                    (stock.physical_qty - qty, stock.reserved_qty - qty)
                } else {
                    if stock.available_qty < qty {
                        return Err(InventoryError::InsufficientStock {
                            item_id: catalog_item_id,
                            available: stock.available_qty,
                            requested: qty,
                        });
                    }
                    (stock.physical_qty - qty, stock.reserved_qty)
                };

                update_stock_balance(&mut tx, stock.id, new_physical, new_reserved).await?;
                insert_kardex_movement(
                    &mut tx,
                    cmd.branch_id,
                    cmd.warehouse_id,
                    catalog_item_id,
                    "WORKSHOP_SALE_OUT",
                    -qty,
                    stock.physical_qty,
                    new_physical,
                    stock.avg_unit_cost,
                    "WORK_ORDER",
                    cmd.work_order_id,
                    cmd.actor_user_id,
                )
                .await?;

                stock.avg_unit_cost
            };

            billed_items.push((
                woi_id,
                catalog_item_id,
                description,
                qty,
                unit_price,
                unit_cost,
                affectation,
                breakdown,
                stock_already_deducted,
            ));
        }

        sqlx::query(
            r#"
            INSERT INTO sales (
                id, branch_id, warehouse_id, work_order_id, sale_origin,
                customer_doc_type, customer_doc_number, customer_name,
                subtotal_gravado, subtotal_exonerado, subtotal_inafecto,
                igv_total, grand_total, idempotency_key, created_by
            )
            VALUES ($1, $2, $3, $4, 'WORKSHOP', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
            "#,
        )
        .bind(sale_id)
        .bind(cmd.branch_id)
        .bind(cmd.warehouse_id)
        .bind(cmd.work_order_id)
        .bind(&customer_doc_type)
        .bind(&customer_doc_number)
        .bind(&customer_name)
        .bind(totals.subtotal_gravado)
        .bind(totals.subtotal_exonerado)
        .bind(totals.subtotal_inafecto)
        .bind(totals.igv_total)
        .bind(totals.grand_total)
        .bind(&cmd.idempotency_key)
        .bind(cmd.actor_user_id)
        .execute(&mut *tx)
        .await?;

        for (
            woi_id,
            catalog_item_id,
            description,
            qty,
            unit_price,
            unit_cost,
            affectation,
            breakdown,
            deducted_via_voucher,
        ) in billed_items
        {
            sqlx::query(
                r#"
                INSERT INTO sale_items (
                    id, sale_id, branch_id, warehouse_id, catalog_item_id,
                    work_order_item_id, description, qty, unit_price, unit_cost,
                    tax_affectation_code, igv_rate, igv_amount, line_total,
                    stock_deducted_via_voucher
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
                "#,
            )
            .bind(Uuid::now_v7())
            .bind(sale_id)
            .bind(cmd.branch_id)
            .bind(cmd.warehouse_id)
            .bind(catalog_item_id)
            .bind(woi_id)
            .bind(description)
            .bind(qty)
            .bind(unit_price)
            .bind(unit_cost)
            .bind(affectation.code())
            .bind(breakdown.igv_rate)
            .bind(breakdown.igv_amount)
            .bind(breakdown.line_total)
            .bind(deducted_via_voucher)
            .execute(&mut *tx)
            .await?;
        }

        let edoc_status = if cmd.document_type == "NV" {
            "DRAFT"
        } else {
            "QUEUED"
        };

        sqlx::query(
            r#"
            INSERT INTO electronic_documents (
                id, branch_id, sale_id, document_type, series, correlative, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            "#,
        )
        .bind(edoc_id)
        .bind(cmd.branch_id)
        .bind(sale_id)
        .bind(&cmd.document_type)
        .bind(&cmd.series)
        .bind(cmd.correlative)
        .bind(edoc_status)
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            r#"
            UPDATE work_orders
            SET status = 'BILLED', updated_at = NOW()
            WHERE id = $1
            "#,
        )
        .bind(cmd.work_order_id)
        .execute(&mut *tx)
        .await?;

        let outbox_event_id = enqueue_outbox_event(
            &mut tx,
            OutboxEventInput {
                branch_id: cmd.branch_id,
                aggregate_type: "WORK_ORDER",
                aggregate_id: cmd.work_order_id,
                event_type: "WORK_ORDER_SETTLED",
                payload: json!({
                    "work_order_id": cmd.work_order_id,
                    "sale_id": sale_id,
                    "electronic_document_id": edoc_id,
                    "document_type": cmd.document_type,
                    "series": cmd.series,
                    "correlative": cmd.correlative,
                    "grand_total": totals.grand_total.to_string(),
                }),
                idempotency_key: &format!("wo:{}:settled", cmd.idempotency_key),
            },
        )
        .await?;

        tx.commit().await?;

        Ok(SaleResult {
            sale_id,
            electronic_document_id: edoc_id,
            outbox_event_id,
            grand_total: totals.grand_total,
        })
    }
}

async fn lock_stock_balance(
    tx: &mut Transaction<'_, Postgres>,
    branch_id: Uuid,
    warehouse_id: Uuid,
    catalog_item_id: Uuid,
) -> Result<LockedStock, InventoryError> {
    let row = sqlx::query(
        r#"
        SELECT id, physical_qty, reserved_qty, available_qty, avg_unit_cost
        FROM stock_balances
        WHERE branch_id = $1 AND warehouse_id = $2 AND catalog_item_id = $3
        FOR UPDATE
        "#,
    )
    .bind(branch_id)
    .bind(warehouse_id)
    .bind(catalog_item_id)
    .fetch_optional(&mut **tx)
    .await?
    .ok_or(InventoryError::StockNotFound(catalog_item_id))?;

    Ok(LockedStock {
        id: row.get("id"),
        physical_qty: row.get("physical_qty"),
        reserved_qty: row.get("reserved_qty"),
        available_qty: row.get("available_qty"),
        avg_unit_cost: row.get("avg_unit_cost"),
    })
}

async fn update_stock_balance(
    tx: &mut Transaction<'_, Postgres>,
    stock_id: Uuid,
    physical_qty: Decimal,
    reserved_qty: Decimal,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        UPDATE stock_balances
        SET physical_qty = $2, reserved_qty = $3, updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(stock_id)
    .bind(physical_qty)
    .bind(reserved_qty)
    .execute(&mut **tx)
    .await?;

    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn insert_kardex_movement(
    tx: &mut Transaction<'_, Postgres>,
    branch_id: Uuid,
    warehouse_id: Uuid,
    catalog_item_id: Uuid,
    movement_type: &str,
    qty_delta: Decimal,
    balance_before: Decimal,
    balance_after: Decimal,
    unit_cost: Decimal,
    reference_type: &str,
    reference_id: Uuid,
    created_by: Option<Uuid>,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        INSERT INTO inventory_movements (
            id, branch_id, warehouse_id, catalog_item_id, movement_type,
            qty_delta, balance_before, balance_after, unit_cost,
            reference_type, reference_id, created_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(branch_id)
    .bind(warehouse_id)
    .bind(catalog_item_id)
    .bind(movement_type)
    .bind(qty_delta)
    .bind(balance_before)
    .bind(balance_after)
    .bind(unit_cost)
    .bind(reference_type)
    .bind(reference_id)
    .bind(created_by)
    .execute(&mut **tx)
    .await?;

    Ok(())
}
