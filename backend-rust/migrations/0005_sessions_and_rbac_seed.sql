-- 0005_sessions_and_rbac_seed.sql
-- Server-side sessions (HttpOnly cookie + CSRF) and base RBAC roles/permissions seed.

CREATE TABLE user_sessions (
    id          UUID PRIMARY KEY,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    branch_id   UUID NOT NULL REFERENCES branches(id),
    token_hash  VARCHAR(128) NOT NULL UNIQUE,
    csrf_token  VARCHAR(128) NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_sessions_active
    ON user_sessions(token_hash)
    WHERE revoked_at IS NULL;

-- Base Roles
INSERT INTO roles (id, code, name, description) VALUES
    ('01940000-0000-7000-8000-000000000101', 'ADMIN', 'Administrador General', 'Control total de la sucursal y auditoría'),
    ('01940000-0000-7000-8000-000000000102', 'CAJERO_POS', 'Cajero / Mostrador POS', 'Ventas mostrador, facturación y consultas de stock'),
    ('01940000-0000-7000-8000-000000000103', 'JEFE_TALLER', 'Jefe de Taller', 'Gestión de OT, reservas y liquidación de taller'),
    ('01940000-0000-7000-8000-000000000104', 'ALMACENERO', 'Almacenero', 'Despacho de vales de consumo e ingresos de stock')
ON CONFLICT (code) DO NOTHING;

-- Base Permissions
INSERT INTO permissions (id, code, description) VALUES
    ('01940000-0000-7000-8000-000000000201', 'inventory.read', 'Consultar catálogo y saldos de stock'),
    ('01940000-0000-7000-8000-000000000202', 'pos.sell', 'Ejecutar ventas POS y emitir comprobantes'),
    ('01940000-0000-7000-8000-000000000203', 'workshop.voucher.issue', 'Emitir vales de consumo inmediato en bahía'),
    ('01940000-0000-7000-8000-000000000204', 'workshop.order.settle', 'Liquidar y facturar Órdenes de Trabajo'),
    ('01940000-0000-7000-8000-000000000205', 'audit.read', 'Consultar bitácora forense de auditoría')
ON CONFLICT (code) DO NOTHING;

-- Grant all base permissions to ADMIN
INSERT INTO role_permissions (role_id, permission_id)
SELECT '01940000-0000-7000-8000-000000000101', id FROM permissions
ON CONFLICT DO NOTHING;

-- CAJERO_POS: inventory.read, pos.sell
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('01940000-0000-7000-8000-000000000102', '01940000-0000-7000-8000-000000000201'),
    ('01940000-0000-7000-8000-000000000102', '01940000-0000-7000-8000-000000000202')
ON CONFLICT DO NOTHING;

-- JEFE_TALLER: inventory.read, workshop.order.settle
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('01940000-0000-7000-8000-000000000103', '01940000-0000-7000-8000-000000000201'),
    ('01940000-0000-7000-8000-000000000103', '01940000-0000-7000-8000-000000000204')
ON CONFLICT DO NOTHING;

-- ALMACENERO: inventory.read, workshop.voucher.issue
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('01940000-0000-7000-8000-000000000104', '01940000-0000-7000-8000-000000000201'),
    ('01940000-0000-7000-8000-000000000104', '01940000-0000-7000-8000-000000000203')
ON CONFLICT DO NOTHING;
