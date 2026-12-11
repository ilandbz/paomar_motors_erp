-- 0006_superadmin_and_user_management.sql
-- Adds SUPER_ADMIN role, granular user management & password rotation permissions,
-- and password hygiene columns on users.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS password_changed_at  TIMESTAMPTZ;

-- Super Administrator role
INSERT INTO roles (id, code, name, description) VALUES
    ('01940000-0000-7000-8000-000000000100', 'SUPER_ADMIN', 'Super Administrador', 'Control absoluto multi-sucursal, gestión de administradores y auditoría')
ON CONFLICT (code) DO NOTHING;

-- User management and password permissions
INSERT INTO permissions (id, code, description) VALUES
    ('01940000-0000-7000-8000-000000000206', 'users.read', 'Listar cuentas de usuario y roles RBAC'),
    ('01940000-0000-7000-8000-000000000207', 'users.manage', 'Crear, editar, cambiar rol y activar/suspender usuarios'),
    ('01940000-0000-7000-8000-000000000208', 'users.reset_password', 'Restablecer contraseñas y revocar sesiones de usuarios'),
    ('01940000-0000-7000-8000-000000000209', 'auth.change_own_password', 'Cambiar la contraseña propia con verificación actual')
ON CONFLICT (code) DO NOTHING;

-- SUPER_ADMIN receives every permission
INSERT INTO role_permissions (role_id, permission_id)
SELECT '01940000-0000-7000-8000-000000000100', id FROM permissions
ON CONFLICT DO NOTHING;

-- ADMIN receives user management and own password change
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('01940000-0000-7000-8000-000000000101', '01940000-0000-7000-8000-000000000206'),
    ('01940000-0000-7000-8000-000000000101', '01940000-0000-7000-8000-000000000207'),
    ('01940000-0000-7000-8000-000000000101', '01940000-0000-7000-8000-000000000208'),
    ('01940000-0000-7000-8000-000000000101', '01940000-0000-7000-8000-000000000209')
ON CONFLICT DO NOTHING;

-- All operational roles can change their own password
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('01940000-0000-7000-8000-000000000102', '01940000-0000-7000-8000-000000000209'),
    ('01940000-0000-7000-8000-000000000103', '01940000-0000-7000-8000-000000000209'),
    ('01940000-0000-7000-8000-000000000104', '01940000-0000-7000-8000-000000000209')
ON CONFLICT DO NOTHING;
