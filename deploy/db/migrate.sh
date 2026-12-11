#!/usr/bin/env bash
# deploy/db/migrate.sh
# Ejecuta las migraciones embebidas de Laravel for Rust (`database/migrations/*.rs`)
# usando el rol exclusivo `paomar_migrator` y reafirma restricciones append-only para `paomar_app`.
# Uso en VPS (Ubuntu/Linux):
#   ./deploy/db/migrate.sh
#   MIGRATOR_DATABASE_URL="postgres://paomar_migrator:...@localhost:5432/paomar_erp" ./deploy/db/migrate.sh
#   MIGRATOR_DATABASE_URL_FILE="/etc/paomar/creds/db_migrator_url" ./deploy/db/migrate.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
BACKEND_DIR="${REPO_ROOT}/backend-rust"
BACKEND_BIN="${BACKEND_BIN:-/opt/paomar-erp/backend/paomar-backend}"

# Resolver URL de migracion: argumento > MIGRATOR_DATABASE_URL_FILE > MIGRATOR_DATABASE_URL > .env
DB_URL="${1:-}"
if [[ -z "${DB_URL}" && -n "${MIGRATOR_DATABASE_URL_FILE:-}" && -f "${MIGRATOR_DATABASE_URL_FILE}" ]]; then
    DB_URL="$(tr -d '\r\n' < "${MIGRATOR_DATABASE_URL_FILE}")"
fi
if [[ -z "${DB_URL}" && -n "${MIGRATOR_DATABASE_URL:-}" ]]; then
    DB_URL="${MIGRATOR_DATABASE_URL}"
fi
if [[ -z "${DB_URL}" && -f "${REPO_ROOT}/.env" ]]; then
    DB_URL="$(grep -E '^MIGRATOR_DATABASE_URL=' "${REPO_ROOT}/.env" | head -n1 | cut -d'=' -f2- | tr -d '\r' || true)"
fi

if [[ -z "${DB_URL}" ]]; then
    echo "ERROR: Define MIGRATOR_DATABASE_URL, MIGRATOR_DATABASE_URL_FILE o pasa la URL como primer argumento." >&2
    exit 1
fi

echo "==> Ejecutando migraciones de Laravel for Rust (database/migrations)..."
if [[ -x "${BACKEND_BIN}" ]]; then
    DATABASE_URL="${DB_URL}" DATABASE_URL_FILE="" "${BACKEND_BIN}" migrate --force
elif [[ -x "${BACKEND_DIR}/target/release/paomar-backend" ]]; then
    DATABASE_URL="${DB_URL}" DATABASE_URL_FILE="" "${BACKEND_DIR}/target/release/paomar-backend" migrate --force
else
    (
        cd "${BACKEND_DIR}"
        DATABASE_URL="${DB_URL}" DATABASE_URL_FILE="" cargo run -- migrate --force
    )
fi

if command -v psql >/dev/null 2>&1; then
    echo "==> Reafirmando restricciones append-only para paomar_app (si existe)..."
    psql "${DB_URL}" -v ON_ERROR_STOP=1 -q <<'SQL'
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'paomar_app') THEN
        IF to_regclass('public.audit_logs') IS NOT NULL THEN
            REVOKE UPDATE, DELETE ON TABLE public.audit_logs FROM paomar_app;
        END IF;
        IF to_regclass('public.inventory_movements') IS NOT NULL THEN
            REVOKE UPDATE, DELETE ON TABLE public.inventory_movements FROM paomar_app;
        END IF;
        IF to_regclass('public.cash_movements') IS NOT NULL THEN
            REVOKE UPDATE, DELETE ON TABLE public.cash_movements FROM paomar_app;
        END IF;
    END IF;
END
$$;
SQL
fi

echo "==> Migracion completada."
