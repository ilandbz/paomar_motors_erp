---
name: paomar-einvoice-connector
description: Motor de facturación electrónica SUNAT Perú en Go/Rust con Adapter Pattern, soporte de exoneración de IGV (Amazonía), idempotencia y protección criptográfica del CDT.
---

# Conector de Facturación Electrónica SUNAT — Paomar Motor's E.I.R.L.

## 1. Arquitectura Desacoplada (*Adapter Pattern*)
Definir una interfaz única de transporte tributario (`TaxProviderAdapter`) con dos implementaciones intercambiables por configuración de sucursal:
1. **`SunatDirectAdapter` (Prioritario):** Generación UBL 2.1, canonicalización C14N, firma XMLDSig (RSA-SHA256) y envío directo por SOAP/REST a SUNAT (Beta/Producción) sin costo por comprobante.
2. **`OsePseAdapter` (Contingencia/Escalabilidad):** Adaptador listo para delegar el envío XML firmado o JSON a un OSE/PSE autorizado sin tocar la lógica del ERP.

## 2. Alcance Tributario y Exoneración de IGV
- **Comprobantes soportados:**
  - `01` Factura Electrónica, `03` Boleta de Venta Electrónica, `07` Nota de Crédito, `08` Nota de Débito, `09` Guía de Remisión Remitente (GRE vía API REST OAuth2 SUNAT) y `NV` Nota de Venta Interna (no enviada a SUNAT).
- **Soporte Tributario por Ítem (Gravado + Exonerado Amazonía):**
  - Cada línea de venta/OT almacena explícitamente `tax_affectation_code`:
    - `10`: Gravado - Operación Onerosa (IGV 18 % configurable por vigencia).
    - `20`: Exonerado - Operación Onerosa (Ley de Promoción de la Inversión en la Amazonía — IGV `0.00`, leyenda SUNAT `2001: BIENES TRANSFERIDOS EN LA AMAZONÍA...` / `2002: SERVICIOS PRESTADOS EN LA AMAZONÍA...` inyectada automáticamente en el UBL).
    - `30`: Inafecto - Operación Onerosa.
  - Cálculo por línea con redondeo estricto a 2 decimales y validación de cuadre (`sum(line_totals) == document_total`) antes de firmar.

## 3. Seguridad del Certificado Digital (CDT `.pfx`) y Credenciales SOL
- **Cifrado en reposo:** El archivo `.pfx` y la clave del certificado nunca residen en texto plano. Se almacenan cifrados con **AES-256-GCM**.
- **Descifrado efímero en RAM:** El worker en Go/Rust lee la llave maestra desde `LoadCredential` / Docker Secret, descifra el `.pfx` únicamente en memoria volátil durante la firma y sobrescribe los slices de bytes con ceros tras generar el XML.
- **Usuario Secundario SOL:** Usar exclusivamente un usuario secundario creado en SUNAT Operaciones en Línea con permisos restringidos a emisión electrónica y GRE.

## 4. Ciclo de Estados, Idempotencia y Resiliencia
- **Estados del comprobante:** `DRAFT` $\rightarrow$ `QUEUED` $\rightarrow$ `SIGNING` $\rightarrow$ `SENT_PENDING_CDR` $\rightarrow$ `ACCEPTED` | `ACCEPTED_WITH_OBSERVATIONS` | `REJECTED` | `VOIDED`.
- **Idempotencia:** Clave única `(branch_id, document_type, series, correlative)` bloqueada con secuencia transaccional en PostgreSQL para evitar saltos o duplicados de correlativos.
- **Reintentos:** Backoff exponencial (`5s, 30s, 2m, 10m`) ante timeouts o códigos HTTP `5xx` de SUNAT, consultando `getStatusCdr` antes de reenviar para evitar error `1033` (comprobante ya informado).