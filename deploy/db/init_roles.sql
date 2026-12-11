-- deploy/db/init_roles.sql
-- Principio de mínimo privilegio en PostgreSQL 16+ (ejecutar como superusuario postgres).
-- Reemplaza las contraseñas antes de ejecutar en producción (o usa variables psql: -v migrator_pass='...' -v app_pass='...').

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

-- Permisos del rol de migraciones (DDL controlado en esquema public, SIN SUPERUSER)
GRANT CONNECT ON DATABASE paomar_erp TO paomar_migrator;
GRANT USAGE, CREATE ON SCHEMA public TO paomar_migrator;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO paomar_migrator;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO paomar_migrator;

-- Permisos del rol de aplicación (SIN DDL, SIN SUPERUSER)
GRANT CONNECT ON DATABASE paomar_erp TO paomar_app;
GRANT USAGE ON SCHEMA public TO paomar_app;

-- Tablas operacionales existentes: SELECT, INSERT, UPDATE
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO paomar_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO paomar_app;

-- Permisos por defecto para futuras tablas creadas por paomar_migrator
ALTER DEFAULT PRIVILEGES FOR ROLE paomar_migrator IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE ON TABLES TO paomar_app;
ALTER DEFAULT PRIVILEGES FOR ROLE paomar_migrator IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO paomar_app;

-- Tablas append-only: revocar UPDATE y DELETE explícitamente (idempotente antes o después de migrar)
DO $$
BEGIN
    IF to_regclass('public.audit_logs') IS NOT NULL THEN
        REVOKE UPDATE, DELETE ON TABLE public.audit_logs FROM paomar_app;
    END IF;
    IF to_regclass('public.inventory_movements') IS NOT NULL THEN
        REVOKE UPDATE, DELETE ON TABLE public.inventory_movements FROM paomar_app;
    END IF;
END
$$;
