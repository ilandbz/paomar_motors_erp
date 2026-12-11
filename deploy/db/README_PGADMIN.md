# Guía Rápida: Migrar y Ver el Esquema en PostgreSQL 16+ / pgAdmin

## 1. Crear la base de datos y roles (una sola vez)
- Crea la base de datos `paomar_erp` (UTF-8) en PostgreSQL / pgAdmin.
- Ejecuta `deploy/db/init_roles.sql` como superusuario `postgres` (reemplazando `CHANGE_ME_MIGRATOR` y `CHANGE_ME_APP` por contraseñas seguras).
- Recuerda codificar caracteres especiales en URLs PostgreSQL (por ejemplo, `@` como `%40`).

## 2. Migrar todo con un solo comando (sin archivo por archivo)

### En Windows (desarrollo local)
```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\db\migrate.ps1
```

### En VPS Ubuntu / Linux (producción)
```bash
chmod +x deploy/db/migrate.sh
MIGRATOR_DATABASE_URL="postgres://paomar_migrator:<PASS>@localhost:5432/paomar_erp" ./deploy/db/migrate.sh
```
*(Con `systemd` / secretos en archivo: `MIGRATOR_DATABASE_URL_FILE=/etc/paomar/creds/db_migrator_url ./deploy/db/migrate.sh`)*

### Con Docker Compose (VPS)
```bash
docker compose -f deploy/docker-compose.yml exec -T postgres psql -U paomar_migrator -d paomar_erp -c "SELECT 1;"
# O ejecutando migrate.sh desde el host apuntando al puerto/red de postgres o con sqlx-cli
```

### Alternativa nativa con Rust (`sqlx-cli`)
Si instalas `sqlx-cli` (`cargo install sqlx-cli --no-default-features --features postgres`), también puedes ejecutar:
```bash
sqlx migrate run --source backend-rust/migrations --database-url "$MIGRATOR_DATABASE_URL"
```
> **Nota:** Elige un solo mecanismo (`migrate.sh`/`migrate.ps1` con `schema_migrations` **o** `sqlx migrate run` con `_sqlx_migrations`) para cada base de datos para no duplicar el historial de migraciones.

## 3. Ver el diagrama ER visual en pgAdmin
- Clic derecho sobre la base de datos `paomar_erp` -> **ERD For Database**.
