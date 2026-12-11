use laravel::db::Transaction;

const SQL: &str = r#"
CREATE TABLE cash_registers (
    id          UUID PRIMARY KEY,
    branch_id   UUID NOT NULL REFERENCES branches(id),
    code        VARCHAR(16) NOT NULL,
    name        VARCHAR(100) NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (branch_id, code)
);

CREATE TABLE cash_sessions (
    id                       UUID PRIMARY KEY,
    branch_id                UUID NOT NULL REFERENCES branches(id),
    cash_register_id         UUID NOT NULL REFERENCES cash_registers(id),
    status                   VARCHAR(16) NOT NULL CHECK (status IN ('OPEN', 'CLOSED')),
    opened_by                UUID NOT NULL REFERENCES users(id),
    closed_by                UUID REFERENCES users(id),
    opening_balance          NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (opening_balance >= 0),
    expected_closing_balance NUMERIC(12, 2),
    counted_closing_balance  NUMERIC(12, 2),
    difference_amount        NUMERIC(12, 2),
    closing_notes            TEXT,
    opened_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at                TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_cash_sessions_one_open_per_register
    ON cash_sessions(cash_register_id)
    WHERE status = 'OPEN';

CREATE TABLE cash_movements (
    id               UUID PRIMARY KEY,
    branch_id        UUID NOT NULL REFERENCES branches(id),
    cash_session_id  UUID NOT NULL REFERENCES cash_sessions(id) ON DELETE RESTRICT,
    movement_type    VARCHAR(24) NOT NULL CHECK (movement_type IN (
        'OPENING',
        'SALE_IN',
        'WORKSHOP_IN',
        'MANUAL_IN',
        'EXPENSE_OUT',
        'BANK_DEPOSIT_OUT'
    )),
    payment_method   VARCHAR(24) NOT NULL CHECK (payment_method IN (
        'CASH',
        'YAPE_PLIN',
        'CARD',
        'TRANSFER'
    )),
    amount           NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    direction        VARCHAR(8) NOT NULL CHECK (direction IN ('IN', 'OUT')),
    reference        VARCHAR(120) NOT NULL,
    notes            TEXT,
    actor_user_id    UUID REFERENCES users(id),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cash_movements_session ON cash_movements(cash_session_id, created_at DESC);

CREATE TRIGGER trg_cash_movements_immutable
BEFORE UPDATE OR DELETE ON cash_movements
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

INSERT INTO cash_registers (id, branch_id, code, name)
VALUES (
    '01940000-0000-7000-8000-000000000301',
    '01940000-0000-7000-8000-000000000001',
    'CAJA-01',
    'Caja Principal Mostrador'
)
ON CONFLICT (branch_id, code) DO NOTHING;
"#;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.query(SQL).unprepared().await?;
    Ok(())
}
