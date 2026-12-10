-- 0002_catalog_and_inventory.sql
-- Automotive catalog, auditable stock balances (physical/reserved/available), and immutable kardex.

CREATE TABLE catalog_items (
    id                          UUID PRIMARY KEY,
    sku                         VARCHAR(64) NOT NULL UNIQUE,
    oem_code                    VARCHAR(64),
    name                        VARCHAR(200) NOT NULL,
    item_type                   VARCHAR(24) NOT NULL CHECK (item_type IN ('PART', 'LUBRICANT_BULK', 'SERVICE')),
    workshop_dispatch_mode      VARCHAR(24) NOT NULL CHECK (workshop_dispatch_mode IN ('RESERVE_ON_APPROVE', 'IMMEDIATE_VOUCHER')),
    unit_of_measure             VARCHAR(16) NOT NULL DEFAULT 'NIU',
    default_tax_affectation     VARCHAR(2) NOT NULL DEFAULT '10' CHECK (default_tax_affectation IN ('10', '20', '30')),
    unit_cost                   NUMERIC(14, 4) NOT NULL DEFAULT 0.0000 CHECK (unit_cost >= 0),
    sale_price                  NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (sale_price >= 0),
    shelf_location              VARCHAR(64),
    is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_catalog_items_oem ON catalog_items(oem_code) WHERE oem_code IS NOT NULL;

CREATE TABLE stock_balances (
    id              UUID PRIMARY KEY,
    branch_id       UUID NOT NULL REFERENCES branches(id),
    warehouse_id    UUID NOT NULL REFERENCES warehouses(id),
    catalog_item_id UUID NOT NULL REFERENCES catalog_items(id),
    physical_qty    NUMERIC(12, 3) NOT NULL DEFAULT 0.000 CHECK (physical_qty >= 0),
    reserved_qty    NUMERIC(12, 3) NOT NULL DEFAULT 0.000 CHECK (reserved_qty >= 0),
    available_qty   NUMERIC(12, 3) GENERATED ALWAYS AS (physical_qty - reserved_qty) STORED,
    avg_unit_cost   NUMERIC(14, 4) NOT NULL DEFAULT 0.0000 CHECK (avg_unit_cost >= 0),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (branch_id, warehouse_id, catalog_item_id),
    CHECK (physical_qty >= reserved_qty)
);

CREATE INDEX idx_stock_balances_lookup ON stock_balances(branch_id, warehouse_id, catalog_item_id);

-- Immutable Kardex (Ledger)
CREATE TABLE inventory_movements (
    id              UUID PRIMARY KEY,
    branch_id       UUID NOT NULL REFERENCES branches(id),
    warehouse_id    UUID NOT NULL REFERENCES warehouses(id),
    catalog_item_id UUID NOT NULL REFERENCES catalog_items(id),
    movement_type   VARCHAR(32) NOT NULL CHECK (movement_type IN (
        'PURCHASE_IN',
        'DIRECT_PURCHASE_IN',
        'POS_SALE_OUT',
        'WORKSHOP_RESERVE',
        'WORKSHOP_RELEASE',
        'WORKSHOP_VOUCHER_OUT',
        'WORKSHOP_SALE_OUT',
        'CREDIT_NOTE_RETURN_IN',
        'ADJUSTMENT_IN',
        'ADJUSTMENT_OUT'
    )),
    qty_delta       NUMERIC(12, 3) NOT NULL,
    balance_before  NUMERIC(12, 3) NOT NULL,
    balance_after   NUMERIC(12, 3) NOT NULL,
    unit_cost       NUMERIC(14, 4) NOT NULL CHECK (unit_cost >= 0),
    reference_type  VARCHAR(32) NOT NULL,
    reference_id    UUID NOT NULL,
    notes           TEXT,
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inv_movements_branch_wh_item ON inventory_movements(branch_id, warehouse_id, catalog_item_id, created_at DESC);
CREATE INDEX idx_inv_movements_ref ON inventory_movements(reference_type, reference_id);

-- Enforce strict immutability on kardex
CREATE TRIGGER trg_inventory_movements_immutable
BEFORE UPDATE OR DELETE ON inventory_movements
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
