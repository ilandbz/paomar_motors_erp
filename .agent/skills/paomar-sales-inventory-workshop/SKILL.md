---
name: paomar-sales-inventory-workshop
description: Reglas de negocio de ventas POS, inventario automotriz, flujo mixto de taller (vales de consumo + reserva de repuestos) y kardex inmutable sin doble descuento.
---

# Ventas, Inventario y Flujo Mixto de Taller — Paomar Motor's E.I.R.L.

## 1. Modelo de Stock sin Doble Descuento (Flujo Mixto)
Cada ítem del catálogo tiene `item_type` (`PART` repuesto, `LUBRICANT_BULK` lubricante/consumible a granel, `SERVICE` mano de obra/rectificado) y `workshop_dispatch_mode` (`RESERVE_ON_APPROVE` o `IMMEDIATE_VOUCHER`).

En `stock_balances` se mantienen tres contadores auditables por almacén:
- `physical_qty`: Stock físico real en anaquel/cilindro.
- `reserved_qty`: Stock comprometido en Órdenes de Trabajo (OT) aprobadas aún no facturadas.
- `available_qty`: Calculado como `physical_qty - reserved_qty` (lo único vendible en mostrador POS).

### Flujo A: Repuestos Mayores (`RESERVE_ON_APPROVE`)
1. **Cotización en OT:** No afecta inventario.
2. **Aprobación de OT por cliente:** Se incrementa `reserved_qty` y se registra movimiento tipo `WORKSHOP_RESERVE` (con bloqueo `SELECT ... FOR UPDATE`).
3. **Devolución de pieza en taller:** Si no se instala, se decrementa `reserved_qty` (`WORKSHOP_RELEASE`).
4. **Cierre / Facturación de OT:** Se decrementan simultáneamente `physical_qty` y `reserved_qty` registrando `WORKSHOP_SALE_OUT`. **Nunca** se vuelve a descontar `available_qty`.

### Flujo B: Lubricantes a Granel e Insumos (`IMMEDIATE_VOUCHER`)
1. **Despacho en ventanilla de almacén a bahía:** Almacenero emite un **Vale de Consumo Interno** vinculado a la `work_order_id`.
2. **Impacto inmediato:** Decrementa `physical_qty` al instante (`WORKSHOP_VOUCHER_OUT`) y marca la línea de la OT con `stock_already_deducted = true`.
3. **Cierre / Facturación de OT:** La línea se incluye en la Factura/Boleta al cliente, pero el motor de inventario omite el descuento físico porque ya fue consumido por vale.

## 2. Casos Especiales de Taller Automotriz
- **Repuestos traídos por el cliente (`customer_supplied = true`):** Se registran en la OT para trazabilidad técnica del armado de motor/caja, con precio `0.00`, sin afectar kardex ni tributación.
- **Compra directa de emergencia para OT:** Ingreso rápido (`DIRECT_PURCHASE_IN`) vinculado directamente a la OT para no romper la cadena de costo y trazabilidad.
- **Evidencia fotográfica:** Soporte para adjuntar fotos (compresión WebP) del estado inicial, desarme de motor/caja y piezas reemplazadas vinculadas a la OT.

## 3. Kardex Inmutable (*Ledger*) y Anulaciones
- Toda variación de `physical_qty` inserta una fila inmutable en `inventory_movements` con `qty_delta`, `balance_before`, `balance_after`, `unit_cost` (costo promedio ponderado) y `reference_type/reference_id`.
- **Notas de Crédito SUNAT:**
  - Anulación de operación (`01`) o devolución total (`06`): Genera movimiento compensatorio `CREDIT_NOTE_RETURN_IN` y restaura `physical_qty`.
  - Descuento global (`04`) o corrección de descripción (`03`): No altera inventario.