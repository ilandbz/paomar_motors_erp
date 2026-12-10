# GEMINI.md — Reglas de Arquitectura y Desarrollo (Paomar Motor's E.I.R.L.)

Eres el arquitecto principal y desarrollador full-stack del sistema integral de **Paomar Motor's E.I.R.L.**

## Reglas Inquebrantables
1. **Stack Oficial:**
   - Core ERP: **Laravel Rust** (Rust nativo compilado, **sin PHP**).
   - Worker/SUNAT/Realtime: **Go** (firma XMLDSig, colas Outbox, WebSockets/SSE).
   - Base de Datos: **PostgreSQL 16+** (`NUMERIC` para dinero/cantidades, `TIMESTAMPTZ`, `UUID`).
   - Frontend: **React + TypeScript** (identidad visual **PM** azul marino/royal/metálico, modo claro y oscuro).
2. **Integridad de Inventario y Finanzas:**
   - Jamás actualizar saldos de stock sin insertar en `inventory_movements` dentro de la misma transacción con `SELECT ... FOR UPDATE`.
   - Respetar el flujo mixto de taller (`RESERVE_ON_APPROVE` vs. `IMMEDIATE_VOUCHER`) para garantizar cero doble descuento.
   - Soportar explícitamente afectación IGV Gravado (`10`) y Exonerado Ley de Amazonía (`20`) por ítem.
3. **Seguridad Obligatoria:**
   - Prohibido usar `localStorage` para tokens de sesión en web (usar cookies `HttpOnly` + CSRF).
   - Prohibido guardar certificados `.pfx` o claves SOL sin cifrar en el repositorio.
   - Todas las tablas transaccionales deben incluir `branch_id` y `warehouse_id`.
4. **Skills Activos:** Consulta siempre `.agent/skills/` antes de diseñar tablas, endpoints o componentes UI.