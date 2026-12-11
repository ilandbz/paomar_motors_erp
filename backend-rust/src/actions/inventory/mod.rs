pub mod tax;

use laravel::db::{self, Transaction};
use laravel::numeric::Decimal;
use laravel::str::{self, Uuid};
use serde_json::json;

use crate::actions::inventory::tax::{compute_line_tax, default_igv_rate, zero_decimal, DocumentTotals};
use crate::actions::outbox::{self, OutboxEventInput};
use crate::support::inventory::{
    InventoryError, IssueVoucherCommand, PosSaleCommand, SaleResult, SettleWorkOrderCommand,
    TaxAffectation, VoucherResult,
};

#[derive(Debug, Clone, db::FromRow)]
struct OpenCashSessionRow {
    #[allow(dead_code)]
    id: Uuid,
}

#[derive(Debug, Clone, db::FromRow)]
struct LockedStock {
    id: Uuid,
    physical_qty: Decimal,
    reserved_qty: Decimal,
    available_qty: Decimal,
    avg_unit_cost: Decimal,
}

#[derive(Debug, Clone, db::FromRow)]
struct VoucherCandidateRow {
    catalog_item_id: Uuid,
    qty: Decimal,
    dispatch_mode: String,
    customer_supplied: bool,
    stock_already_deducted: bool,
}

#[derive(Debug, Clone, db::FromRow)]
struct WorkOrderHeaderRow {
    status: String,
    customer_doc_type: String,
    customer_doc_number: String,
    customer_name: String,
}

#[derive(Debug, Clone, db::FromRow)]
struct WorkOrderBillableItemRow {
    id: Uuid,
    catalog_item_id: Uuid,
    description: String,
    qty: Decimal,
    unit_price: Decimal,
    tax_affectation_code: String,
    customer_supplied: bool,
    stock_reserved: bool,
    stock_already_deducted: bool,
    item_type: String,
}

/// Executes a POS sale atomically:
/// locks stock rows (`FOR UPDATE`) in deterministic order, deducts physical stock,
/// writes immutable kardex entries, creates sale + electronic document, and enqueues outbox + `pg_notify`.
pub async fn execute_pos_sale(mut cmd: PosSaleCommand) -> laravel::Result<SaleResult> {
    if cmd.lines.is_empty() {
        return Err(InventoryError::EmptyLines.into());
    }

    // Deterministic sort by catalog_item_id prevents deadlocks under concurrent POS checkouts...
    cmd.lines.sort_by_key(|line| line.catalog_item_id);

    db::transaction(async move |tx| {
        let branch_id = cmd.branch_id;
        let open_cash_session = db::query!(
            tx,
            r#"
            SELECT id
            FROM cash_sessions
            WHERE branch_id = {branch_id}
              AND status = 'OPEN'
            LIMIT 1
            "#
        )
        .select_one_as::<OpenCashSessionRow>()
        .await?;

        if open_cash_session.is_none() {
            return Err(InventoryError::CashSessionClosed.into());
        }

        let sale_id = str::uuid7();
        let edoc_id = str::uuid7();
        let igv_rate = default_igv_rate();
        let zero = zero_decimal();

        let mut totals = DocumentTotals::default();
        let mut prepared_items = Vec::with_capacity(cmd.lines.len());

        for line in cmd.lines {
            if line.qty <= zero {
                return Err(InventoryError::InvalidQuantity(line.qty).into());
            }

            let unit_cost = if line.is_service {
                zero_decimal()
            } else {
                let stock = lock_stock_balance(
                    tx,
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
                    }
                    .into());
                }

                let new_physical = &stock.physical_qty - &line.qty;
                let qty_delta = -&line.qty;

                update_stock_balance(tx, stock.id, &new_physical, &stock.reserved_qty).await?;
                insert_kardex_movement(
                    tx,
                    cmd.branch_id,
                    cmd.warehouse_id,
                    line.catalog_item_id,
                    "POS_SALE_OUT",
                    &qty_delta,
                    &stock.physical_qty,
                    &new_physical,
                    &stock.avg_unit_cost,
                    "SALE",
                    sale_id,
                    cmd.actor_user_id,
                )
                .await?;

                stock.avg_unit_cost
            };

            let breakdown =
                compute_line_tax(&line.qty, &line.unit_price, line.tax_affectation, &igv_rate);
            totals.accumulate(line.tax_affectation, &breakdown);
            prepared_items.push((line, unit_cost, breakdown));
        }

        let branch_id = cmd.branch_id;
        let warehouse_id = cmd.warehouse_id;
        let customer_doc_type = cmd.customer_doc_type;
        let customer_doc_number = cmd.customer_doc_number;
        let customer_name = cmd.customer_name;
        let subtotal_gravado = &totals.subtotal_gravado;
        let subtotal_exonerado = &totals.subtotal_exonerado;
        let subtotal_inafecto = &totals.subtotal_inafecto;
        let igv_total = &totals.igv_total;
        let grand_total = &totals.grand_total;
        let idempotency_key = &cmd.idempotency_key;
        let actor_user_id = cmd.actor_user_id;

        db::query!(
            tx,
            r#"
            INSERT INTO sales (
                id, branch_id, warehouse_id, work_order_id, sale_origin,
                customer_doc_type, customer_doc_number, customer_name,
                subtotal_gravado, subtotal_exonerado, subtotal_inafecto,
                igv_total, grand_total, idempotency_key, created_by
            )
            VALUES (
                {sale_id}, {branch_id}, {warehouse_id}, NULL, 'POS',
                {customer_doc_type}, {customer_doc_number}, {customer_name},
                {subtotal_gravado}, {subtotal_exonerado}, {subtotal_inafecto},
                {igv_total}, {grand_total}, {idempotency_key}, {actor_user_id}
            )
            "#
        )
        .insert()
        .await?;

        for (line, unit_cost, breakdown) in prepared_items {
            let item_id = str::uuid7();
            let catalog_item_id = line.catalog_item_id;
            let description = line.description;
            let qty = line.qty;
            let unit_price = line.unit_price;
            let tax_code = line.tax_affectation.code();
            let line_igv_rate = breakdown.igv_rate;
            let line_igv_amount = breakdown.igv_amount;
            let line_total = breakdown.line_total;

            db::query!(
                tx,
                r#"
                INSERT INTO sale_items (
                    id, sale_id, branch_id, warehouse_id, catalog_item_id,
                    work_order_item_id, description, qty, unit_price, unit_cost,
                    tax_affectation_code, igv_rate, igv_amount, line_total,
                    stock_deducted_via_voucher
                )
                VALUES (
                    {item_id}, {sale_id}, {branch_id}, {warehouse_id}, {catalog_item_id},
                    NULL, {description}, {qty}, {unit_price}, {unit_cost},
                    {tax_code}, {line_igv_rate}, {line_igv_amount}, {line_total},
                    FALSE
                )
                "#
            )
            .insert()
            .await?;
        }

        let edoc_status = if cmd.document_type == "NV" {
            "DRAFT"
        } else {
            "QUEUED"
        };
        let document_type = &cmd.document_type;
        let series = &cmd.series;
        let correlative = cmd.correlative;

        db::query!(
            tx,
            r#"
            INSERT INTO electronic_documents (
                id, branch_id, sale_id, document_type, series, correlative, status
            )
            VALUES (
                {edoc_id}, {branch_id}, {sale_id}, {document_type},
                {series}, {correlative}, {edoc_status}
            )
            "#
        )
        .insert()
        .await?;

        let outbox_idempotency = format!("sale:{}:completed", cmd.idempotency_key);
        let outbox_event_id = outbox::enqueue_event(
            tx,
            OutboxEventInput {
                branch_id,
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
                idempotency_key: &outbox_idempotency,
            },
        )
        .await?;

        Ok(SaleResult {
            sale_id,
            electronic_document_id: edoc_id,
            outbox_event_id,
            grand_total: totals.grand_total,
        })
    })
    .await
}

/// Flow B (`IMMEDIATE_VOUCHER`): Issues an immediate workshop consumption voucher for bulk lubricants/consumables.
/// Deducts `physical_qty` right away and flags `stock_already_deducted = TRUE` to guarantee zero double-deduction at OT billing.
pub async fn issue_workshop_voucher(cmd: IssueVoucherCommand) -> laravel::Result<VoucherResult> {
    db::transaction(async move |tx| {
        let work_order_item_id = cmd.work_order_item_id;
        let work_order_id = cmd.work_order_id;
        let branch_id = cmd.branch_id;
        let warehouse_id = cmd.warehouse_id;

        let candidate = db::query!(
            tx,
            r#"
            SELECT catalog_item_id, qty, dispatch_mode, customer_supplied, stock_already_deducted
            FROM work_order_items
            WHERE id = {work_order_item_id}
              AND work_order_id = {work_order_id}
              AND branch_id = {branch_id}
              AND warehouse_id = {warehouse_id}
            FOR UPDATE
            "#
        )
        .select_one_as::<VoucherCandidateRow>()
        .await?
        .ok_or(InventoryError::VoucherNotEligible(work_order_item_id))?;

        if candidate.dispatch_mode != "IMMEDIATE_VOUCHER"
            || candidate.customer_supplied
            || candidate.stock_already_deducted
        {
            return Err(InventoryError::VoucherNotEligible(work_order_item_id).into());
        }

        let stock =
            lock_stock_balance(tx, branch_id, warehouse_id, candidate.catalog_item_id).await?;
        if stock.available_qty < candidate.qty {
            return Err(InventoryError::InsufficientStock {
                item_id: candidate.catalog_item_id,
                available: stock.available_qty,
                requested: candidate.qty,
            }
            .into());
        }

        let voucher_id = str::uuid7();
        let new_physical = &stock.physical_qty - &candidate.qty;
        let qty_delta = -&candidate.qty;

        update_stock_balance(tx, stock.id, &new_physical, &stock.reserved_qty).await?;
        insert_kardex_movement(
            tx,
            branch_id,
            warehouse_id,
            candidate.catalog_item_id,
            "WORKSHOP_VOUCHER_OUT",
            &qty_delta,
            &stock.physical_qty,
            &new_physical,
            &stock.avg_unit_cost,
            "WORKSHOP_VOUCHER",
            voucher_id,
            cmd.actor_user_id,
        )
        .await?;

        db::query!(
            tx,
            r#"
            UPDATE work_order_items
            SET stock_already_deducted = TRUE, updated_at = NOW()
            WHERE id = {work_order_item_id}
            "#
        )
        .update()
        .await?;

        let voucher_number = &cmd.voucher_number;
        let catalog_item_id = candidate.catalog_item_id;
        let qty = &candidate.qty;
        let issued_by = cmd.actor_user_id;
        let received_by_name = &cmd.received_by_name;

        db::query!(
            tx,
            r#"
            INSERT INTO workshop_vouchers (
                id, branch_id, warehouse_id, work_order_id, work_order_item_id,
                voucher_number, catalog_item_id, qty, issued_by, received_by_name
            )
            VALUES (
                {voucher_id}, {branch_id}, {warehouse_id}, {work_order_id}, {work_order_item_id},
                {voucher_number}, {catalog_item_id}, {qty}, {issued_by}, {received_by_name}
            )
            "#
        )
        .insert()
        .await?;

        let outbox_idempotency = format!("voucher:{voucher_id}:issued");
        let outbox_event_id = outbox::enqueue_event(
            tx,
            OutboxEventInput {
                branch_id,
                aggregate_type: "WORKSHOP_VOUCHER",
                aggregate_id: voucher_id,
                event_type: "WORKSHOP_VOUCHER_ISSUED",
                payload: json!({
                    "voucher_id": voucher_id,
                    "work_order_id": work_order_id,
                    "catalog_item_id": catalog_item_id,
                    "qty": candidate.qty.to_string(),
                }),
                idempotency_key: &outbox_idempotency,
            },
        )
        .await?;

        Ok(VoucherResult {
            voucher_id,
            outbox_event_id,
            balance_after: new_physical,
        })
    })
    .await
}

/// Settles and bills a Workshop Order (OT) atomically with mixed-flow protection:
/// - `customer_supplied = TRUE`: omitted from inventory and billing.
/// - `stock_already_deducted = TRUE` (Flow B): billed without deducting stock again.
/// - `stock_reserved = TRUE` (Flow A): decrements BOTH `physical_qty` and `reserved_qty` together.
pub async fn settle_work_order(cmd: SettleWorkOrderCommand) -> laravel::Result<SaleResult> {
    db::transaction(async move |tx| {
        let work_order_id = cmd.work_order_id;
        let branch_id = cmd.branch_id;
        let warehouse_id = cmd.warehouse_id;
        let igv_rate = default_igv_rate();

        let wo = db::query!(
            tx,
            r#"
            SELECT status, customer_doc_type, customer_doc_number, customer_name
            FROM work_orders
            WHERE id = {work_order_id}
              AND branch_id = {branch_id}
              AND warehouse_id = {warehouse_id}
            FOR UPDATE
            "#
        )
        .select_one_as::<WorkOrderHeaderRow>()
        .await?
        .ok_or(InventoryError::WorkOrderNotBillable(work_order_id))?;

        if wo.status == "BILLED" || wo.status == "CANCELLED" {
            return Err(InventoryError::WorkOrderNotBillable(work_order_id).into());
        }

        let item_rows = db::query!(
            tx,
            r#"
            SELECT
                woi.id, woi.catalog_item_id, woi.description, woi.qty, woi.unit_price,
                woi.tax_affectation_code, woi.customer_supplied, woi.stock_reserved,
                woi.stock_already_deducted, ci.item_type
            FROM work_order_items woi
            JOIN catalog_items ci ON ci.id = woi.catalog_item_id
            WHERE woi.work_order_id = {work_order_id}
            ORDER BY woi.catalog_item_id ASC
            FOR UPDATE OF woi
            "#
        )
        .select_as::<WorkOrderBillableItemRow>()
        .await?;

        let sale_id = str::uuid7();
        let edoc_id = str::uuid7();
        let mut totals = DocumentTotals::default();
        let mut billed_items = Vec::new();

        for row in item_rows {
            if row.customer_supplied {
                continue;
            }

            let affectation = TaxAffectation::from_code(&row.tax_affectation_code)?;
            let breakdown =
                compute_line_tax(&row.qty, &row.unit_price, affectation, &igv_rate);
            totals.accumulate(affectation, &breakdown);

            let unit_cost = if row.item_type == "SERVICE" || row.stock_already_deducted {
                // Zero double-deduction: voucher already deducted physical stock...
                zero_decimal()
            } else {
                let stock =
                    lock_stock_balance(tx, branch_id, warehouse_id, row.catalog_item_id).await?;

                let (new_physical, new_reserved) = if row.stock_reserved {
                    if stock.reserved_qty < row.qty {
                        return Err(InventoryError::InsufficientReservedStock {
                            item_id: row.catalog_item_id,
                            reserved: stock.reserved_qty,
                            requested: row.qty,
                        }
                        .into());
                    }
                    (&stock.physical_qty - &row.qty, &stock.reserved_qty - &row.qty)
                } else {
                    if stock.available_qty < row.qty {
                        return Err(InventoryError::InsufficientStock {
                            item_id: row.catalog_item_id,
                            available: stock.available_qty,
                            requested: row.qty,
                        }
                        .into());
                    }
                    (&stock.physical_qty - &row.qty, stock.reserved_qty.clone())
                };

                let qty_delta = -&row.qty;
                update_stock_balance(tx, stock.id, &new_physical, &new_reserved).await?;
                insert_kardex_movement(
                    tx,
                    branch_id,
                    warehouse_id,
                    row.catalog_item_id,
                    "WORKSHOP_SALE_OUT",
                    &qty_delta,
                    &stock.physical_qty,
                    &new_physical,
                    &stock.avg_unit_cost,
                    "WORK_ORDER",
                    work_order_id,
                    cmd.actor_user_id,
                )
                .await?;

                stock.avg_unit_cost
            };

            billed_items.push((row, unit_cost, affectation, breakdown));
        }

        let customer_doc_type = &wo.customer_doc_type;
        let customer_doc_number = &wo.customer_doc_number;
        let customer_name = &wo.customer_name;
        let subtotal_gravado = &totals.subtotal_gravado;
        let subtotal_exonerado = &totals.subtotal_exonerado;
        let subtotal_inafecto = &totals.subtotal_inafecto;
        let igv_total = &totals.igv_total;
        let grand_total = &totals.grand_total;
        let idempotency_key = &cmd.idempotency_key;
        let actor_user_id = cmd.actor_user_id;

        db::query!(
            tx,
            r#"
            INSERT INTO sales (
                id, branch_id, warehouse_id, work_order_id, sale_origin,
                customer_doc_type, customer_doc_number, customer_name,
                subtotal_gravado, subtotal_exonerado, subtotal_inafecto,
                igv_total, grand_total, idempotency_key, created_by
            )
            VALUES (
                {sale_id}, {branch_id}, {warehouse_id}, {work_order_id}, 'WORKSHOP',
                {customer_doc_type}, {customer_doc_number}, {customer_name},
                {subtotal_gravado}, {subtotal_exonerado}, {subtotal_inafecto},
                {igv_total}, {grand_total}, {idempotency_key}, {actor_user_id}
            )
            "#
        )
        .insert()
        .await?;

        for (row, unit_cost, affectation, breakdown) in billed_items {
            let item_id = str::uuid7();
            let catalog_item_id = row.catalog_item_id;
            let woi_id = row.id;
            let description = row.description;
            let qty = row.qty;
            let unit_price = row.unit_price;
            let tax_code = affectation.code();
            let line_igv_rate = breakdown.igv_rate;
            let line_igv_amount = breakdown.igv_amount;
            let line_total = breakdown.line_total;
            let deducted_via_voucher = row.stock_already_deducted;

            db::query!(
                tx,
                r#"
                INSERT INTO sale_items (
                    id, sale_id, branch_id, warehouse_id, catalog_item_id,
                    work_order_item_id, description, qty, unit_price, unit_cost,
                    tax_affectation_code, igv_rate, igv_amount, line_total,
                    stock_deducted_via_voucher
                )
                VALUES (
                    {item_id}, {sale_id}, {branch_id}, {warehouse_id}, {catalog_item_id},
                    {woi_id}, {description}, {qty}, {unit_price}, {unit_cost},
                    {tax_code}, {line_igv_rate}, {line_igv_amount}, {line_total},
                    {deducted_via_voucher}
                )
                "#
            )
            .insert()
            .await?;
        }

        let edoc_status = if cmd.document_type == "NV" {
            "DRAFT"
        } else {
            "QUEUED"
        };
        let document_type = &cmd.document_type;
        let series = &cmd.series;
        let correlative = cmd.correlative;

        db::query!(
            tx,
            r#"
            INSERT INTO electronic_documents (
                id, branch_id, sale_id, document_type, series, correlative, status
            )
            VALUES (
                {edoc_id}, {branch_id}, {sale_id}, {document_type},
                {series}, {correlative}, {edoc_status}
            )
            "#
        )
        .insert()
        .await?;

        db::query!(
            tx,
            r#"
            UPDATE work_orders
            SET status = 'BILLED', updated_at = NOW()
            WHERE id = {work_order_id}
            "#
        )
        .update()
        .await?;

        let outbox_idempotency = format!("wo:{}:settled", cmd.idempotency_key);
        let outbox_event_id = outbox::enqueue_event(
            tx,
            OutboxEventInput {
                branch_id,
                aggregate_type: "WORK_ORDER",
                aggregate_id: work_order_id,
                event_type: "WORK_ORDER_SETTLED",
                payload: json!({
                    "work_order_id": work_order_id,
                    "sale_id": sale_id,
                    "electronic_document_id": edoc_id,
                    "document_type": cmd.document_type,
                    "series": cmd.series,
                    "correlative": cmd.correlative,
                    "grand_total": totals.grand_total.to_string(),
                }),
                idempotency_key: &outbox_idempotency,
            },
        )
        .await?;

        Ok(SaleResult {
            sale_id,
            electronic_document_id: edoc_id,
            outbox_event_id,
            grand_total: totals.grand_total,
        })
    })
    .await
}

async fn lock_stock_balance(
    tx: &mut Transaction<'_>,
    branch_id: Uuid,
    warehouse_id: Uuid,
    catalog_item_id: Uuid,
) -> laravel::Result<LockedStock> {
    let stock = db::query!(
        tx,
        r#"
        SELECT id, physical_qty, reserved_qty, available_qty, avg_unit_cost
        FROM stock_balances
        WHERE branch_id = {branch_id}
          AND warehouse_id = {warehouse_id}
          AND catalog_item_id = {catalog_item_id}
        FOR UPDATE
        "#
    )
    .select_one_as::<LockedStock>()
    .await?
    .ok_or(InventoryError::StockNotFound(catalog_item_id))?;

    Ok(stock)
}

async fn update_stock_balance(
    tx: &mut Transaction<'_>,
    stock_id: Uuid,
    physical_qty: &Decimal,
    reserved_qty: &Decimal,
) -> laravel::Result<()> {
    db::query!(
        tx,
        r#"
        UPDATE stock_balances
        SET physical_qty = {physical_qty}, reserved_qty = {reserved_qty}, updated_at = NOW()
        WHERE id = {stock_id}
        "#
    )
    .update()
    .await?;

    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn insert_kardex_movement(
    tx: &mut Transaction<'_>,
    branch_id: Uuid,
    warehouse_id: Uuid,
    catalog_item_id: Uuid,
    movement_type: &str,
    qty_delta: &Decimal,
    balance_before: &Decimal,
    balance_after: &Decimal,
    unit_cost: &Decimal,
    reference_type: &str,
    reference_id: Uuid,
    created_by: Option<Uuid>,
) -> laravel::Result<()> {
    let movement_id = str::uuid7();

    db::query!(
        tx,
        r#"
        INSERT INTO inventory_movements (
            id, branch_id, warehouse_id, catalog_item_id, movement_type,
            qty_delta, balance_before, balance_after, unit_cost,
            reference_type, reference_id, created_by
        )
        VALUES (
            {movement_id}, {branch_id}, {warehouse_id}, {catalog_item_id}, {movement_type},
            {qty_delta}, {balance_before}, {balance_after}, {unit_cost},
            {reference_type}, {reference_id}, {created_by}
        )
        "#
    )
    .insert()
    .await?;

    Ok(())
}
