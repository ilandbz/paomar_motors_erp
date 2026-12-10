-- deploy/db/init_roles.sql
-- Principio de mínimo privilegio en PostgreSQL 16+ (ejecutar como superusuario postgres).
-- Reemplaza las contraseñas antes de ejecutar en producción.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'paomar_migrator') THEN
        CREATE ROLE paomar_migrator LOGIN PASSWORD 'CHANGE_ME_MIGRATOR';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'paomar_app') THEN
        CREATE ROLE paomar_app LOGIN PASSWORD 'CHANGE_ME_APP';
    END IF;
END
$$;

-- Permisos del rol de aplicación (SIN DDL, SIN SUPERUSER)
GRANT CONNECT ON DATABASE paomar_erp TO paomar_app;
GRANT USAGE ON SCHEMA public TO paomar_app;

-- Tablas operacionales: SELECT, INSERT, UPDATE
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO paomar_app;

-- Tablas append-only: revocar UPDATE y DELETE explícitamente
REVOKE UPDATE, DELETE ON TABLE audit_logs FROM paomar_app;
REVOKE UPDATE, DELETE ON TABLE inventory_movements FROM paomar_app;
