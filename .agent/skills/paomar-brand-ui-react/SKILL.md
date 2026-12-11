---
name: paomar-brand-ui-react
description: Identidad visual de Paomar Motor's E.I.R.L. en React + TypeScript, diseño industrial azul/metálico, modo claro/oscuro, UX rápida de mostrador/taller y seguridad frontend.
---

# Identidad Visual & UI en Tiempo Real — Paomar Motor's E.I.R.L.

## 1. Sistema Visual e Identidad de Marca
- **Emblema:** Logotipo circular **PM** con pistones, biela y engranaje (sin textos externos en el isotipo de barra lateral/favicon; versión completa con nombre para cabecera de login y PDFs A4/ticket térmico 80mm).
- **Paleta Cromática (CSS Variables / Tokens):**
  - **Azul Marino Corporativo (Primary Dark):** `#0F294A`
  - **Azul Royal Mecánico (Primary Action):** `#1D5FA7`
  - **Gris Acero Metálico (Neutral / Borders):** `#64748B` / `#94A3B8`
  - **Modo Oscuro de Taller (High-Contrast Dark):** Fondo base `#0B1320`, tarjetas `#131F33` (optimizado para pantallas en zonas de taller con reflejos).
  - **Modo Claro de Mostrador:** Fondo `#F8FAFC`, tarjetas `#FFFFFF` con bordes `#CBD5E1`.
  - **Semántica estricta (reservada solo para estados):** Verde `#10B981` (Aceptado SUNAT / Stock Óptimo), Ámbar `#F59E0B` (Stock Bajo / OT en Proceso), Rojo `#EF4444` (Rechazado SUNAT / Stock Agotado).

## 2. Patrones UX para Mostrador y Taller Automotriz
- **Buscador Rápido Global (`Ctrl + K`):** Búsqueda instantánea con debounce (`150ms`) por código OEM, código alternativo, aplicación vehicular (ej. *Hilux 2KD*, *Navara YD25*), viscosidad (`15W40`, `20W50`) o ubicación física en anaquel, mostrando en una sola vista: `Stock Disponible` vs. `Reservado en Taller`.
- **Selectores Interactivos (Prohibido `<select>` estático para entidades grandes):** Toda selección de **Clientes**, **Productos/Repuestos**, **Servicios** o **Proveedores** en POS, Cotizaciones, Órdenes de Taller, Compras y Cuentas por Cobrar debe usar un **buscador interactivo con filtrado en tiempo real** (como `CustomerSearchSelect.tsx`), filtrando por nombre, DNI/RUC, SKU, OEM, teléfono o placa, con soporte de teclado (`Enter` / `Escape`).
- **Lenguaje Claro para el Usuario Final:** Evitar tecnicismos de ingeniería en etiquetas visibles de la UI (no mostrar *RBAC*, *Kanban*, *Omnibox*, *Outbox* ni *audit_logs*; usar *Usuarios y Permisos*, *Órdenes de Taller*, *Buscador rápido*, *En Cola SUNAT*, *Registro de auditoría*).
- **Control Estricto de Caja:** Bloquear en UI y en backend la emisión de boletas/facturas y el registro de cobros cuando el turno de caja esté cerrado, ofreciendo acceso directo a *Caja & Arqueo*.
- **Ficha Rápida por Placa / VIN y Ticket de Ingreso:** Al digitar la placa o seleccionar un cliente en recepción de taller, autocompletar vehículo/kilometraje y emitir inmediatamente el **Ticket / Constancia de Ingreso (80mm / A4)** con checklist de recepción y firmas.
- **Tablero de Órdenes de Taller en Tiempo Real:** Columnas (`Recepción` $\rightarrow$ `Diagnóstico` $\rightarrow$ `Esperando Repuestos` $\rightarrow$ `En Reparación` $\rightarrow$ `Listo para Entrega`) actualizadas vía WebSocket/SSE sin recargar página, con modal de detalle para cargar repuestos, emitir vales de consumo y liquidar en un solo comprobante.

## 3. Seguridad Frontend (React + TypeScript)
- **Almacenamiento seguro de sesión:** Prohibido guardar tokens de sesión en `localStorage` o `sessionStorage`. Usar cookies `HttpOnly; Secure; SameSite=Lax` con cabecera `X-CSRF-TOKEN`.
- **Canales Tiempo Real seguros:** Solicitar un token efímero de suscripción (`/api/v1/realtime/token`, TTL 30s) para autenticar la conexión WebSocket/SSE privada por sucursal.
- **Prevención XSS:** Renderizado seguro por defecto en React, prohibido `dangerouslySetInnerHTML` sin sanitización estricta, y validación de formularios con esquemas tipados (`Zod`).