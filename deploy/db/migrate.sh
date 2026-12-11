#!/usr/bin/env bash
# deploy/db/migrate.sh
# Ejecuta todas las migraciones SQL pendientes en orden, de forma transaccional e idempotente.
# Uso en VPS (Ubuntu/Linux):
#   ./deploy/db/migrate.sh
#   MIGRATOR_DATABASE_URL="postgres://paomar_migrator:...@localhost:5432/paomar_erp" ./deploy/db/migrate.sh
#   MIGRATOR_DATABASE_URL_FILE="/etc/paomar/creds/db_migrator_url" ./deploy/db/migrate.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
MIGRATIONS_DIR="${MIGRATIONS_DIR:-${REPO_ROOT}/backend-rust/migrations}"

if ! command -v psql >/dev/null 2>&1; then
    echo "ERROR: 'psql' no esta instalado. En Ubuntu/Debian ejecuta: sudo apt-get install -y postgresql-client" >&2
    exit 1
fi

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

if [[ ! -d "${MIGRATIONS_DIR}" ]]; then
    echo "ERROR: No se encontro la carpeta de migraciones: ${MIGRATIONS_DIR}" >&2
    exit 1
fi

sha256_file() {
    if command -v sha256sum >/dev/null 2>&1; then
        sha256sum "$1" | awk '{print $1}'
    else
        shasum -a 256 "$1" | awk '{print $1}'
    fi
}

echo "==> Validando conexion a PostgreSQL..."
psql "${DB_URL}" -v ON_ERROR_STOP=1 -qtAc "SELECT 'Conectado como ' || current_user || ' en ' || current_database();"

echo "==> Asegurando tabla de control schema_migrations..."
psql "${DB_URL}" -v ON_ERROR_STOP=1 -q <<'SQL'
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     VARCHAR(255) PRIMARY KEY,
    checksum    VARCHAR(64) NOT NULL,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
SQL

applied_count=0
skipped_count=0

shopt -s nullglob
migration_files=("${MIGRATIONS_DIR}"/*.sql)
shopt -u nullglob

if [[ ${#migration_files[@]} -eq 0 ]]; then
    echo "No se encontraron archivos .sql en ${MIGRATIONS_DIR}"
    exit 0
fi

# Orden lexicografico garantizado (0001_, 0002_, ...)
IFS=$'\n' sorted_files=($(printf '%s\n' "${migration_files[@]}" | sort))
unset IFS

for file in "${sorted_files[@]}"; do
    version="$(basename "${file}")"
    checksum="$(sha256_file "${file}")"
    existing_checksum="$(psql "${DB_URL}" -v ON_ERROR_STOP=1 -qtA \
        -v ver="${version}" <<'SQL'
SELECT checksum FROM schema_migrations WHERE version = :'ver';
SQL
)"

    if [[ -n "${existing_checksum}" ]]; then
        if [[ "${existing_checksum}" != "${checksum}" ]]; then
            echo "ERROR: La migracion '${version}' ya fue aplicada pero su checksum cambio (BD=${existing_checksum}, archivo=${checksum})." >&2
            exit 1
        fi
        echo "  [SKIP]  ${version}"
        skipped_count=$((skipped_count + 1))
        continue
    fi

    echo "  [APPLY] ${version}"
    psql "${DB_URL}" -v ON_ERROR_STOP=1 -q \
        -v ver="${version}" \
        -v chk="${checksum}" <<SQL
BEGIN;
\i '${file}'
INSERT INTO schema_migrations (version, checksum) VALUES (:'ver', :'chk');
COMMIT;
SQL
    applied_count=$((applied_count + 1))
done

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
    END IF;
END
$$;
SQL

echo "==> Migracion completada: ${applied_count} aplicadas, ${skipped_count} omitidas."
