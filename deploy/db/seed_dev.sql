-- deploy/db/seed_dev.sql
-- Datos de prueba para validar POS, Inventario, Flujo Mixto de Taller y Exoneración Amazonía (20).
-- Ejecutar solo en entorno local/pruebas: psql -U postgres -d paomar_erp -f deploy/db/seed_dev.sql

-- 1. Usuario Administrador de pruebas (rol ADMIN)
INSERT INTO users (id, branch_id, role_id, username, email, full_name, password_hash, is_active)
VALUES (
    '01940000-0000-7000-8000-000000000301',
    '01940000-0000-7000-8000-000000000001',
    '01940000-0000-7000-8000-000000000101',
    'admin',
    'admin@paomarmotors.pe',
    'Administrador Paomar (Local)',
    'DEV_HASH_PLACEHOLDER_REPLACE_WITH_ARGON2',
    TRUE
)
ON CONFLICT (username) DO NOTHING;

-- 2. Catálogo automotriz de prueba (Repuesto Gravado 10, Lubricante Granel Amazonía 20, Servicio)
INSERT INTO catalog_items (
    id, sku, oem_code, name, item_type, workshop_dispatch_mode,
    unit_of_measure, default_tax_affectation, unit_cost, sale_price, shelf_location
) VALUES
    (
        '01940000-0000-7000-8000-000000000401',
        'REP-HILUX-001',
        '15600-41010',
        'Filtro de Aceite Toyota Hilux 2KD/1KD Original',
        'PART',
        'RESERVE_ON_APPROVE',
        'NIU',
        '10',
        28.5000,
        45.00,
        'A-01-03'
    ),
    (
        '01940000-0000-7000-8000-000000000402',
        'LUB-15W40-GL',
        NULL,
        'Aceite Diésel 15W40 CI-4 a Granel (Galón)',
        'LUBRICANT_BULK',
        'IMMEDIATE_VOUCHER',
        'GLL',
        '20',
        52.0000,
        78.00,
        'CIL-02'
    ),
    (
        '01940000-0000-7000-8000-000000000403',
        'SRV-MANT-001',
        NULL,
        'Servicio de Cambio de Aceite y Revisión de Frenos',
        'SERVICE',
        'RESERVE_ON_APPROVE',
        'ZZ',
        '10',
        0.0000,
        80.00,
        NULL
    )
ON CONFLICT (sku) DO NOTHING;

-- 3. Saldos iniciales en Almacén Central
INSERT INTO stock_balances (
    id, branch_id, warehouse_id, catalog_item_id, physical_qty, reserved_qty, avg_unit_cost
) VALUES
    (
        '01940000-0000-7000-8000-000000000501',
        '01940000-0000-7000-8000-000000000001',
        '01940000-0000-7000-8000-000000000002',
        '01940000-0000-7000-8000-000000000401',
        25.000,
        0.000,
        28.5000
    ),
    (
        '01940000-0000-7000-8000-000000000502',
        '01940000-0000-7000-8000-000000000001',
        '01940000-0000-7000-8000-000000000002',
        '01940000-0000-7000-8000-000000000402',
        55.000,
        0.000,
        52.0000
    )
ON CONFLICT (branch_id, warehouse_id, catalog_item_id) DO NOTHING;
