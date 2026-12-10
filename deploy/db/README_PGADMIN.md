# Guía Rápida: Crear y Ver el Esquema en PostgreSQL 16 / pgAdmin

1. **Crear la base de datos en pgAdmin:**
   - Clic derecho en **Databases** -> **Create** -> **Database...**
   - Nombre: `paomar_erp` (UTF-8).

2. **Ejecutar las migraciones en orden (Query Tool sobre `paomar_erp`):**
   1. `backend-rust/migrations/0001_org_and_rbac.sql`
   2. `backend-rust/migrations/0002_catalog_and_inventory.sql`
   3. `backend-rust/migrations/0003_workshop.sql`
   4. `backend-rust/migrations/0004_sales_einvoice_outbox.sql`
   5. `backend-rust/migrations/0005_sessions_and_rbac_seed.sql`

3. **Aplicar roles de mínimo privilegio:**
   - Ejecuta `deploy/db/init_roles.sql` (cambiando las contraseñas de ejemplo).

4. **Ver el diagrama ER visual en pgAdmin:**
   - Clic derecho sobre la base de datos `paomar_erp` -> **ERD For Database**.
