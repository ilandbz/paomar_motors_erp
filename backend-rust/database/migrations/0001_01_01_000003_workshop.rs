use laravel::db::Transaction;

const SQL: &str = r#"
CREATE TABLE work_orders (
    id                  UUID PRIMARY KEY,
    branch_id           UUID NOT NULL REFERENCES branches(id),
    warehouse_id        UUID NOT NULL REFERENCES warehouses(id),
    order_number        VARCHAR(32) NOT NULL,
    status              VARCHAR(32) NOT NULL CHECK (status IN (
        'RECEPTION',
        'DIAGNOSIS',
        'WAITING_PARTS',
        'APPROVED',
        'IN_REPAIR',
        'READY_FOR_DELIVERY',
        'BILLED',
        'CANCELLED'
    )),
    customer_doc_type   VARCHAR(2) NOT NULL DEFAULT '1',
    customer_doc_number VARCHAR(15) NOT NULL,
    customer_name       VARCHAR(200) NOT NULL,
    vehicle_plate       VARCHAR(16) NOT NULL,
    vehicle_vin         VARCHAR(32),
    vehicle_description VARCHAR(200),
    mileage_km          INTEGER CHECK (mileage_km >= 0),
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (branch_id, order_number)
);

CREATE INDEX idx_work_orders_branch_status ON work_orders(branch_id, status);
CREATE INDEX idx_work_orders_plate ON work_orders(branch_id, vehicle_plate);

CREATE TABLE work_order_items (
    id                      UUID PRIMARY KEY,
    work_order_id           UUID NOT NULL REFERENCES work_orders(id) ON DELETE RESTRICT,
    branch_id               UUID NOT NULL REFERENCES branches(id),
    warehouse_id            UUID NOT NULL REFERENCES warehouses(id),
    catalog_item_id         UUID NOT NULL REFERENCES catalog_items(id),
    description             VARCHAR(250) NOT NULL,
    dispatch_mode           VARCHAR(24) NOT NULL CHECK (dispatch_mode IN ('RESERVE_ON_APPROVE', 'IMMEDIATE_VOUCHER')),
    qty                     NUMERIC(12, 3) NOT NULL CHECK (qty > 0),
    unit_price              NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    tax_affectation_code    VARCHAR(2) NOT NULL DEFAULT '10' CHECK (tax_affectation_code IN ('10', '20', '30')),
    customer_supplied       BOOLEAN NOT NULL DEFAULT FALSE,
    stock_reserved          BOOLEAN NOT NULL DEFAULT FALSE,
    stock_already_deducted  BOOLEAN NOT NULL DEFAULT FALSE,
    line_total              NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (NOT (stock_reserved AND stock_already_deducted))
);

CREATE INDEX idx_wo_items_work_order ON work_order_items(work_order_id);

CREATE TABLE workshop_vouchers (
    id                  UUID PRIMARY KEY,
    branch_id           UUID NOT NULL REFERENCES branches(id),
    warehouse_id        UUID NOT NULL REFERENCES warehouses(id),
    work_order_id       UUID NOT NULL REFERENCES work_orders(id),
    work_order_item_id  UUID NOT NULL REFERENCES work_order_items(id),
    voucher_number      VARCHAR(32) NOT NULL,
    catalog_item_id     UUID NOT NULL REFERENCES catalog_items(id),
    qty                 NUMERIC(12, 3) NOT NULL CHECK (qty > 0),
    issued_by           UUID REFERENCES users(id),
    received_by_name    VARCHAR(160) NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (branch_id, voucher_number)
);

CREATE INDEX idx_workshop_vouchers_wo ON workshop_vouchers(work_order_id);
"#;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.query(SQL).unprepared().await?;
    Ok(())
}
