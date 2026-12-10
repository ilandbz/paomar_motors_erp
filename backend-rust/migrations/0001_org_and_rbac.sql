-- 0001_org_and_rbac.sql
-- Multi-branch / multi-warehouse foundation, RBAC, and append-only audit_logs.

CREATE TABLE branches (
    id          UUID PRIMARY KEY,
    code        VARCHAR(16) NOT NULL UNIQUE,
    name        VARCHAR(120) NOT NULL,
    ruc         VARCHAR(11) NOT NULL,
    address     TEXT NOT NULL,
    ubigeo      VARCHAR(6) NOT NULL,
    is_amazonia BOOLEAN NOT NULL DEFAULT FALSE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE warehouses (
    id          UUID PRIMARY KEY,
    branch_id   UUID NOT NULL REFERENCES branches(id),
    code        VARCHAR(16) NOT NULL,
    name        VARCHAR(120) NOT NULL,
    is_default  BOOLEAN NOT NULL DEFAULT FALSE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (branch_id, code)
);

CREATE TABLE roles (
    id          UUID PRIMARY KEY,
    code        VARCHAR(48) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE permissions (
    id          UUID PRIMARY KEY,
    code        VARCHAR(80) NOT NULL UNIQUE,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE role_permissions (
    role_id       UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
    id              UUID PRIMARY KEY,
    branch_id       UUID NOT NULL REFERENCES branches(id),
    role_id         UUID NOT NULL REFERENCES roles(id),
    username        VARCHAR(64) NOT NULL UNIQUE,
    email           VARCHAR(160) NOT NULL UNIQUE,
    full_name       VARCHAR(160) NOT NULL,
    password_hash   TEXT NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_branch_id ON users(branch_id);

-- Append-only forensic audit log
CREATE TABLE audit_logs (
    id            UUID PRIMARY KEY,
    branch_id     UUID NOT NULL REFERENCES branches(id),
    actor_user_id UUID REFERENCES users(id),
    action        VARCHAR(80) NOT NULL,
    entity_type   VARCHAR(64) NOT NULL,
    entity_id     UUID NOT NULL,
    before_state  JSONB,
    after_state   JSONB,
    reason        TEXT,
    ip_address    INET,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_branch_created ON audit_logs(branch_id, created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

CREATE OR REPLACE FUNCTION prevent_append_only_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Table % is append-only: % operations are forbidden', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

-- Seed inicial: Sede Principal y Almacén Central
INSERT INTO branches (id, code, name, ruc, address, ubigeo, is_amazonia)
VALUES (
    '01940000-0000-7000-8000-000000000001',
    'SEDE-01',
    'Sede Principal - Paomar Motor''s E.I.R.L.',
    '20000000001',
    'Dirección Principal (Actualizar en Configuración)',
    '150101',
    FALSE
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO warehouses (id, branch_id, code, name, is_default)
VALUES (
    '01940000-0000-7000-8000-000000000002',
    '01940000-0000-7000-8000-000000000001',
    'ALM-CENTRAL',
    'Almacén Central',
    TRUE
)
ON CONFLICT (branch_id, code) DO NOTHING;
