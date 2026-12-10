---
name: paomar-architecture-postgres
description: Arquitectura core en Laravel Rust + Go, modelado PostgreSQL con precisión financiera, Transactional Outbox, seguridad transversal y despliegue dual (Docker Compose + systemd).
---

# Arquitectura Core & PostgreSQL — Paomar Motor's E.I.R.L.

## 1. División de Responsabilidades (Rust + Go)
- **`backend-rust` (Laravel Rust):**
  - Expone la API REST versionada `/api/v1` (preparada para React Web y futura App Móvil).
  - Gestiona autenticación (Cookies `HttpOnly` + CSRF para web; Bearer Tokens rotativos para móvil), RBAC granular, catálogo, ventas POS, órdenes de taller (OT), caja y reportes.
  - Ejecuta todas las mutaciones críticas dentro de transacciones ACID en PostgreSQL.
- **`worker-go` (Servicio Go):**
  - Escucha eventos vía `PostgreSQL LISTEN/NOTIFY` y sondea `outbox_events` con `SKIP LOCKED`.
  - Ejecuta firma XMLDSig y envío a SUNAT/OSE de forma asíncrona sin bloquear el mostrador.
  - Mantiene el hub de WebSockets/SSE para notificaciones en tiempo real hacia React y móvil.

## 2. Reglas Estrictas de Base de Datos (PostgreSQL 16+)
- **Tipos de datos obligatorios:**
  - Dinero y costos unitarios: `NUMERIC(14, 4)` para costos internos, `NUMERIC(12, 2)` para totales de comprobante. Prohibido `FLOAT` o `DOUBLE PRECISION`.
  - Cantidades (soporte lubricantes fraccionados): `NUMERIC(12, 3)`.
  - Fechas y auditoría: `TIMESTAMPTZ` siempre en UTC (`DEFAULT NOW()`).
  - Identificadores primarios: `UUID` v7 (ordenables cronológicamente) o `BIGINT GENERATED ALWAYS AS IDENTITY`.
- **Topología Escalable (1 local hoy, multi-sede listo):**
  - Incluir `branch_id` y `warehouse_id` con índices compuestos en `stock_balances`, `inventory_movements`, `sales`, `work_orders` y `cash_registers`.
- **Transactional Outbox (`outbox_events`):**
  - Toda emisión de comprobante electrónico o evento crítico inserta un registro en `outbox_events` (`id`, `aggregate_type`, `aggregate_id`, `event_type`, `payload JSONB`, `idempotency_key UNIQUE`, `status`, `attempts`, `next_retry_at`, `created_at`) en la **misma transacción** de la venta.
- **Auditoría Forense (`audit_logs`):**
  - Tabla append-only (sin permisos `UPDATE`/`DELETE` para el rol de la aplicación) que registra anulaciones, ajustes manuales de stock, cambios de precios y descuentos excepcionales.

## 3. Seguridad y Despliegue Dual
- **Principio de mínimo privilegio en BD:** Usuario `paomar_app` sin permisos `SUPERUSER` ni `DDL` en producción; migraciones ejecutadas por usuario separado `paomar_migrator`.
- **Paridad Docker Compose / `systemd` nativo:**
  - Prohibido hardcodear rutas o credenciales. Toda configuración entra por variables de entorno estandarizadas y secretos montados en `/run/secrets/` (Docker) o `%d/` vía `LoadCredential=` (`systemd`).