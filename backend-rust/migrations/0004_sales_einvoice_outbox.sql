-- 0004_sales_einvoice_outbox.sql
-- POS & Workshop Sales, SUNAT Electronic Documents (IGV 10 / Amazonia 20), and Transactional Outbox.

CREATE TABLE sales (
    id                  UUID PRIMARY KEY,
    branch_id           UUID NOT NULL REFERENCES branches(id),
    warehouse_id        UUID NOT NULL REFERENCES warehouses(id),
    work_order_id       UUID REFERENCES work_orders(id),
    sale_origin         VARCHAR(16) NOT NULL CHECK (sale_origin IN ('POS', 'WORKSHOP')),
    currency_code       VARCHAR(3) NOT NULL DEFAULT 'PEN',
    customer_doc_type   VARCHAR(2) NOT NULL,
    customer_doc_number VARCHAR(15) NOT NULL,
    customer_name       VARCHAR(200) NOT NULL,
    subtotal_gravado    NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (subtotal_gravado >= 0),
    subtotal_exonerado  NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (subtotal_exonerado >= 0),
    subtotal_inafecto   NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (subtotal_inafecto >= 0),
    igv_total           NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (igv_total >= 0),
    grand_total         NUMERIC(12, 2) NOT NULL CHECK (grand_total >= 0),
    idempotency_key     VARCHAR(128) NOT NULL UNIQUE,
    status              VARCHAR(24) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'VOIDED')),
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sales_branch_created ON sales(branch_id, created_at DESC);

CREATE TABLE sale_items (
    id                          UUID PRIMARY KEY,
    sale_id                     UUID NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
    branch_id                   UUID NOT NULL REFERENCES branches(id),
    warehouse_id                UUID NOT NULL REFERENCES warehouses(id),
    catalog_item_id             UUID NOT NULL REFERENCES catalog_items(id),
    work_order_item_id          UUID REFERENCES work_order_items(id),
    description                 VARCHAR(250) NOT NULL,
    qty                         NUMERIC(12, 3) NOT NULL CHECK (qty > 0),
    unit_price                  NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    unit_cost                   NUMERIC(14, 4) NOT NULL DEFAULT 0.0000 CHECK (unit_cost >= 0),
    tax_affectation_code        VARCHAR(2) NOT NULL CHECK (tax_affectation_code IN ('10', '20', '30')),
    igv_rate                    NUMERIC(5, 4) NOT NULL DEFAULT 0.1800 CHECK (igv_rate >= 0),
    igv_amount                  NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (igv_amount >= 0),
    line_total                  NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
    stock_deducted_via_voucher  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sale_items_sale_id ON sale_items(sale_id);

CREATE TABLE electronic_documents (
    id                      UUID PRIMARY KEY,
    branch_id               UUID NOT NULL REFERENCES branches(id),
    sale_id                 UUID NOT NULL REFERENCES sales(id),
    document_type           VARCHAR(2) NOT NULL CHECK (document_type IN ('01', '03', '07', '08', '09', 'NV')),
    series                  VARCHAR(4) NOT NULL,
    correlative             BIGINT NOT NULL CHECK (correlative > 0),
    status                  VARCHAR(32) NOT NULL DEFAULT 'QUEUED' CHECK (status IN (
        'DRAFT',
        'QUEUED',
        'SIGNING',
        'SENT_PENDING_CDR',
        'ACCEPTED',
        'ACCEPTED_WITH_OBSERVATIONS',
        'REJECTED',
        'VOIDED'
    )),
    sunat_response_code     VARCHAR(16),
    sunat_response_message  TEXT,
    xml_hash                VARCHAR(128),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (branch_id, document_type, series, correlative)
);

CREATE INDEX idx_edoc_branch_status ON electronic_documents(branch_id, status);

-- Transactional Outbox for Go Worker (LISTEN/NOTIFY + SKIP LOCKED polling)
CREATE TABLE outbox_events (
    id              UUID PRIMARY KEY,
    branch_id       UUID NOT NULL REFERENCES branches(id),
    aggregate_type  VARCHAR(64) NOT NULL,
    aggregate_id    UUID NOT NULL,
    event_type      VARCHAR(64) NOT NULL,
    payload         JSONB NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    status          VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'PROCESSED', 'DEAD_LETTER')),
    attempts        INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    next_retry_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_error      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at    TIMESTAMPTZ
);

CREATE INDEX idx_outbox_pending_poll
    ON outbox_events (next_retry_at ASC, created_at ASC)
    WHERE status = 'PENDING';
