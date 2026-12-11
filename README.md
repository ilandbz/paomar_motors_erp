# Paomar Motor's E.I.R.L. — Sistema Integral de Gestión, Taller y Facturación Electrónica

Sistema empresarial de alto rendimiento diseñado para **Paomar Motor's E.I.R.L.** (venta de lubricantes, repuestos originales/alternativos y reparación/mantenimiento de motores, cajas, frenos y dirección diésel/gasolinero).

## Arquitectura General

┌─────────────────────────┐      HTTPS / WSS (HttpOnly Cookie / Bearer)
│   Frontend Web React    │ ◄──────────────────────────────────────────┐
│  (Mostrador / Taller)   │                                            │
└────────────┬────────────┘                                            │
│ REST /api/v1                                            ▼
┌────────────▼────────────┐      gRPC / HTTP Interno      ┌─────────────────────────┐
│   Core Backend (Rust)   │ ◄───────────────────────────► │  Worker & SUNAT (Go)    │
│ Laravel Rust + RBAC/ORM │                               │ Firma XMLDSig + WS/SSE  │
└────────────┬────────────┘                               └────────────┬────────────┘
│ SQLx (Transacciones + FOR UPDATE)                       │ SOAP/REST SUNAT
▼                                                         ▼
┌─────────────────────────┐                               ┌─────────────────────────┐
│    PostgreSQL 16+       │ ─── LISTEN/NOTIFY + Outbox ─► │   SUNAT / OSE Adapter   │
│ Kardex + Outbox + Audit │                               │  (CDT .pfx en RAM)      │
└─────────────────────────┘                               └─────────────────────────┘

## Decisiones Arquitectónicas Clave
- **Core Backend:** **Laravel Rust** (100 % nativo compilado, sin PHP) para dominio de negocio, inventario, taller, caja y API `/api/v1`.
- **Concurrencia y SUNAT:** **Go** para workers asíncronos, cola de comprobantes electrónicos, firma XMLDSig y difusión de eventos en tiempo real (WebSockets/SSE).
- **Base de Datos:** **PostgreSQL 16+** con aritmética exacta (`NUMERIC`), kardex inmutable (*append-only*), patrón *Transactional Outbox* y modelo preparado para multi-sucursal/multi-almacén (`branch_id`, `warehouse_id`).
- **Flujo Operativo Mixto:** Consumibles y lubricantes a granel se descuentan por *Vale de Consumo* inmediato en bahía; repuestos mayores quedan *reservados* al aprobar la Orden de Trabajo (OT) y se descuentan definitivamente al liquidar/facturar (evitando doble descuento).
- **Tributación SUNAT Perú:** Factura, Boleta, Notas de Crédito (07) con retorno automático de stock al Kardex, GRE Remitente, Notas de Venta internas y soporte por ítem para **Gravado (18 %)** y **Exonerado de IGV (Ley de Amazonía - código 20)**.
- **Módulos Integrados:** Mostrador POS (bloqueado si Caja está cerrada), Cotizaciones convertibles a POS/OT + WhatsApp, Clientes y Vehículos con descuentos automáticos por nivel, Cuentas por Cobrar, Caja & Arqueo, Órdenes de Taller (con Ticket de Ingreso 80mm/A4, vales y facturación única), Inventario & Kardex, Compras a Proveedores, Comprobantes SUNAT + Notas de Crédito, Reportes con exportación Excel/CSV y Usuarios y Permisos.
- **UX de Búsqueda Eficiente:** Todos los selectores de clientes y productos usan buscadores interactivos en tiempo real (por nombre, DNI/RUC, SKU, OEM o placa), sin menús desplegables estáticos.
- **Despliegue Dual:** Paridad completa entre **Docker Compose** (estándar) e instalación nativa en Ubuntu con **`systemd`** y reverse proxy TLS.

## Mapa de Skills de Antigravity (`.agent/skills/`)
1. `paomar-architecture-postgres`: Arquitectura Rust + Go, PostgreSQL, Outbox y despliegue dual.
2. `paomar-einvoice-connector`: Motor SUNAT Go/Rust, Adapter Pattern, exoneración IGV y bóveda CDT.
3. `paomar-brand-ui-react`: Identidad visual PM, modo claro/oscuro, Omnibox `Ctrl+K` y tiempo real.
4. `paomar-sales-inventory-workshop`: POS, inventario, vales de taller, reservas OT y kardex inmutable.
5. `paomar-automotive-catalog-pricing` *(Fase 2)*: OEM vs. alternativos, compatibilidad vehicular y granel.
6. `paomar-realtime-sync-api` *(Fase 2)*: Contratos `/api/v1` para app móvil y canales WebSocket/SSE.
7. `paomar-security-deploy-ops` *(Fase 2)*: Hardening, RBAC, secretos `LoadCredential` y backups.
8. `paomar-testing-quality-gates` *(Fase 2)*: Pruebas de concurrencia, redondeo SUNAT e idempotencia.