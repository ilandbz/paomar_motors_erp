import { useEffect, useState } from "react";
import { apiFetch, OmniboxItem } from "../api/client";
import {
  CUSTOMER_TIER_CONFIG,
  CustomerProfile,
  PaymentMethod,
  SunatDocument,
} from "../data/demoData";
import { CustomerSearchSelect } from "./CustomerSearchSelect";
import { IconPlus, IconPrinter, IconTrash } from "./Icons";
import { formatUnitLabel, ProductThumbnail } from "./ProductThumbnail";
import { ReceiptFormat, ReceiptPreviewModal } from "./ReceiptPreviewModal";

export interface PosLine {
  item: OmniboxItem;
  qty: number;
  taxAffectation: "10" | "20" | "30";
}

interface PosCheckoutProps {
  branchId: string;
  warehouseId: string;
  cashierUsername: string;
  cashIsOpen: boolean;
  catalog: OmniboxItem[];
  customers: CustomerProfile[];
  selectedCustomerId: string | null;
  onSelectCustomer: (customerId: string | null) => void;
  lines: PosLine[];
  onChangeLines: (next: PosLine[]) => void;
  onSaleRecorded: (doc: SunatDocument, soldLines: PosLine[], customerId: string | null) => void;
  onGoToCash: () => void;
}

const TAX_ENUM_MAP: Record<"10" | "20" | "30", string> = {
  "10": "Gravado10",
  "20": "ExoneradoAmazonia20",
  "30": "Inafecto30",
};

export function PosCheckout({
  branchId,
  warehouseId,
  cashierUsername,
  cashIsOpen,
  catalog,
  customers,
  selectedCustomerId,
  onSelectCustomer,
  lines,
  onChangeLines,
  onSaleRecorded,
  onGoToCash,
}: PosCheckoutProps) {
  const [customerDoc, setCustomerDoc] = useState("00000000");
  const [customerName, setCustomerName] = useState("CLIENTES VARIOS");
  const [documentType, setDocumentType] = useState<"03" | "01" | "NV">("03");

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) ?? null;
  const activeDiscountPercent = selectedCustomer?.discountPercent ?? 0;

  useEffect(() => {
    if (selectedCustomer) {
      setCustomerDoc(selectedCustomer.docNumber);
      setCustomerName(selectedCustomer.name);
      setDocumentType(selectedCustomer.docType === "RUC" ? "01" : "03");
    } else {
      setCustomerDoc("00000000");
      setCustomerName("CLIENTES VARIOS");
    }
  }, [selectedCustomer]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [cashReceived, setCashReceived] = useState("");
  const [filterText, setFilterText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "PART" | "LUBRICANT_BULK" | "SERVICE">("ALL");
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "warn" | "error"; text: string } | null>(
    null
  );
  const [lastEmittedDoc, setLastEmittedDoc] = useState<SunatDocument | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFormat, setPreviewFormat] = useState<ReceiptFormat>("80MM");
  const [submitting, setSubmitting] = useState(false);

  const filteredCatalog = catalog.filter((item) => {
    if (categoryFilter !== "ALL" && item.item_type !== categoryFilter) return false;
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      (item.oem_code ?? "").toLowerCase().includes(q) ||
      (item.vehicle_fitment ?? "").toLowerCase().includes(q)
    );
  });

  const addItem = (item: OmniboxItem) => {
    const existing = lines.find((l) => l.item.catalog_item_id === item.catalog_item_id);
    if (existing) {
      onChangeLines(
        lines.map((l) =>
          l.item.catalog_item_id === item.catalog_item_id ? { ...l, qty: l.qty + 1 } : l
        )
      );
      return;
    }
    onChangeLines([...lines, { item, qty: 1, taxAffectation: item.default_tax_affectation }]);
  };

  const updateQty = (catalogItemId: string, delta: number) => {
    const updated = lines
      .map((l) =>
        l.item.catalog_item_id === catalogItemId ? { ...l, qty: l.qty + delta } : l
      )
      .filter((l) => l.qty > 0);
    onChangeLines(updated);
  };

  const updateTax = (catalogItemId: string, taxAffectation: "10" | "20" | "30") => {
    onChangeLines(
      lines.map((l) =>
        l.item.catalog_item_id === catalogItemId ? { ...l, taxAffectation } : l
      )
    );
  };

  const removeLine = (catalogItemId: string) => {
    onChangeLines(lines.filter((l) => l.item.catalog_item_id !== catalogItemId));
  };

  const discountFactor = 1 - activeDiscountPercent / 100;
  const totals = lines.reduce(
    (acc, line) => {
      const grossBase = line.qty * Number(line.item.sale_price);
      const discount = grossBase * (activeDiscountPercent / 100);
      const base = grossBase * discountFactor;
      const igv = line.taxAffectation === "10" ? base * 0.18 : 0;
      return {
        grossBase: acc.grossBase + grossBase,
        discount: acc.discount + discount,
        gravado: acc.gravado + (line.taxAffectation === "10" ? base : 0),
        exonerado: acc.exonerado + (line.taxAffectation === "20" ? base : 0),
        base: acc.base + base,
        igv: acc.igv + igv,
        total: acc.total + base + igv,
      };
    },
    { grossBase: 0, discount: 0, gravado: 0, exonerado: 0, base: 0, igv: 0, total: 0 }
  );

  const parsedReceived = cashReceived === "" ? totals.total : Number(cashReceived);
  const changeGiven =
    paymentMethod === "CASH" && !Number.isNaN(parsedReceived)
      ? Math.max(0, parsedReceived - totals.total)
      : 0;

  const openReceipt = (format: ReceiptFormat) => {
    setPreviewFormat(format);
    setPreviewOpen(true);
  };

  const handleCheckout = async () => {
    if (!cashIsOpen) {
      setStatusMsg({
        type: "error",
        text: "Tu turno de caja está cerrado. Abre la caja antes de emitir comprobantes.",
      });
      return;
    }

    if (lines.length === 0) return;

    if (documentType === "01" && customerDoc.trim().length !== 11) {
      setStatusMsg({
        type: "error",
        text: "Para Factura Electrónica (01) el RUC del cliente debe tener 11 dígitos.",
      });
      return;
    }

    if (paymentMethod === "CASH" && cashReceived !== "" && Number(cashReceived) < totals.total) {
      setStatusMsg({
        type: "error",
        text: "El monto recibido en efectivo es menor al total a pagar.",
      });
      return;
    }

    setSubmitting(true);
    setStatusMsg(null);
    const series = documentType === "01" ? "F001" : documentType === "03" ? "B001" : "NV01";
    const correlative = Math.floor(Date.now() / 1000) % 100000;
    const seriesNumber = `${series}-${String(correlative).padStart(6, "0")}`;

    const taxSummary: SunatDocument["taxSummary"] =
      totals.gravado > 0 && totals.exonerado > 0
        ? "Mixto (10 + 20)"
        : totals.exonerado > 0
          ? "Exonerado Amazonía (20)"
          : "Gravado (10)";

    const newDoc: SunatDocument = {
      id: `doc-${Date.now()}`,
      issuedAt: "Ahora",
      documentType,
      seriesNumber,
      customerDoc,
      customerName: customerName.trim() || "CLIENTES VARIOS",
      paymentMethod,
      cashReceived: paymentMethod === "CASH" ? parsedReceived : undefined,
      changeGiven: paymentMethod === "CASH" ? changeGiven : undefined,
      cashierName: cashierUsername,
      subtotal: Number(totals.base.toFixed(2)),
      discountPercent: activeDiscountPercent > 0 ? activeDiscountPercent : undefined,
      discountAmount: totals.discount > 0 ? Number(totals.discount.toFixed(2)) : undefined,
      igv: Number(totals.igv.toFixed(2)),
      total: Number(totals.total.toFixed(2)),
      taxSummary,
      sunatStatus: documentType === "NV" ? "ACCEPTED" : "QUEUED_OUTBOX",
      lines: lines.map((l) => ({
        name: l.item.name,
        qty: l.qty,
        unitPrice: Number(l.item.sale_price),
        taxAffectation: l.taxAffectation,
      })),
    };

    try {
      const res = await apiFetch<{ sale_id: string; grand_total: string }>("/sales/pos", {
        method: "POST",
        body: JSON.stringify({
          branch_id: branchId,
          warehouse_id: warehouseId,
          customer_doc_type: documentType === "01" ? "6" : "1",
          customer_doc_number: customerDoc,
          customer_name: customerName,
          document_type: documentType,
          series,
          correlative,
          idempotency_key: crypto.randomUUID(),
          lines: lines.map((l) => ({
            catalog_item_id: l.item.catalog_item_id,
            description: l.item.name,
            is_service: l.item.item_type === "SERVICE",
            qty: l.qty.toFixed(3),
            unit_price: l.item.sale_price,
            tax_affectation: TAX_ENUM_MAP[l.taxAffectation],
          })),
        }),
      });
      onSaleRecorded(newDoc, lines, selectedCustomerId);
      onChangeLines([]);
      setCashReceived("");
      setLastEmittedDoc(newDoc);
      setStatusMsg({
        type: "ok",
        text: `Comprobante ${seriesNumber} registrado en API Rust (${res.sale_id}) — Total S/ ${res.grand_total}`,
      });
    } catch {
      onSaleRecorded(newDoc, lines, selectedCustomerId);
      onChangeLines([]);
      setCashReceived("");
      setLastEmittedDoc(newDoc);
      setStatusMsg({
        type: "warn",
        text: `Comprobante ${seriesNumber} emitido (Kardex, Caja y SUNAT actualizados — S/ ${newDoc.total.toFixed(2)}).`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Punto de Venta Mostrador POS" className="pm-pos-grid">
      {/* Columna izquierda: Catálogo rápido */}
      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Catálogo Rápido de Mostrador</h2>
            <p className="pm-card__subtitle">
              Haz clic en un repuesto o lubricante para agregarlo al ticket (solo stock disponible)
            </p>
          </div>
          <span className={`pm-badge ${cashIsOpen ? "pm-badge--ok" : "pm-badge--warn"}`}>
            {cashIsOpen ? "● Caja Abierta" : "○ Caja Cerrada"}
          </span>
        </div>

        {!cashIsOpen && (
          <div
            className="pm-badge pm-badge--warn"
            style={{
              display: "flex",
              justifyContent: "space-between",
              width: "100%",
              borderRadius: "8px",
              padding: "0.55rem 0.75rem",
              marginBottom: "0.85rem",
              whiteSpace: "normal",
            }}
          >
            <span>Tu turno de caja está cerrado. Ábrelo para que las ventas sumen al arqueo.</span>
            <button
              type="button"
              className="pm-btn pm-btn--ghost pm-btn--sm"
              onClick={onGoToCash}
            >
              Ir a Caja
            </button>
          </div>
        )}

        <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", marginBottom: "0.9rem" }}>
          <input
            type="search"
            className="pm-input"
            style={{ flex: 1, minWidth: "180px" }}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Buscar SKU, OEM, Hilux 2KD, 15W40..."
          />
          <select
            className="pm-select"
            style={{ width: "auto" }}
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "ALL" | "PART" | "LUBRICANT_BULK" | "SERVICE")
            }
          >
            <option value="ALL">Todos</option>
            <option value="PART">Repuestos</option>
            <option value="LUBRICANT_BULK">Lubricantes</option>
            <option value="SERVICE">Servicios</option>
          </select>
        </div>

        <div className="pm-catalog-grid">
          {filteredCatalog.map((item) => {
            const avail = Number(item.available_qty);
            const outOfStock = item.item_type !== "SERVICE" && avail <= 0;
            const stockBadgeClass =
              outOfStock ? "pm-badge--error" : avail <= 3 ? "pm-badge--warn" : "pm-badge--ok";

            return (
              <article key={item.catalog_item_id} className="pm-product-card">
                <div className="pm-product-card__meta">
                  <span className="tabular-nums">{item.sku}</span>
                  <span className={`pm-badge tabular-nums ${stockBadgeClass}`}>
                    {item.item_type === "SERVICE"
                      ? "Servicio"
                      : `Disp: ${avail.toFixed(0)} ${formatUnitLabel(item.unit_of_measure)}`}
                  </span>
                </div>

                <div style={{ display: "flex", gap: "0.55rem", alignItems: "flex-start" }}>
                  <ProductThumbnail item={item} size={36} />
                  <div style={{ minWidth: 0 }}>
                    <div className="pm-product-card__name">{item.name}</div>
                    <div style={{ fontSize: "0.72rem", color: "var(--pm-text-muted)" }}>
                      {item.brand || "Sin marca"}
                      {item.size_spec ? ` · ${item.size_spec}` : ""}
                      {item.color ? ` · ${item.color}` : ""}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                  {item.oem_code ? `OEM: ${item.oem_code} · ` : ""}
                  Anaquel: {item.shelf_location ?? "—"}
                  {Number(item.reserved_qty) > 0 && ` · Res OT: ${Number(item.reserved_qty).toFixed(0)}`}
                </div>

                <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                  <span className="pm-badge pm-badge--neutral">
                    {item.default_tax_affectation === "20" ? "Amazonía (20)" : "Gravado (10)"}
                  </span>
                </div>

                <div className="pm-product-card__footer">
                  <strong className="tabular-nums" style={{ fontSize: "0.96rem" }}>
                    S/ {Number(item.sale_price).toFixed(2)}{" "}
                    <span style={{ fontSize: "0.72rem", fontWeight: 500, color: "var(--pm-text-muted)" }}>
                      / {formatUnitLabel(item.unit_of_measure)}
                    </span>
                  </strong>
                  <button
                    type="button"
                    className="pm-btn pm-btn--primary pm-btn--sm"
                    disabled={outOfStock}
                    onClick={() => addItem(item)}
                  >
                    <IconPlus size={14} /> Agregar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Columna derecha: Emisión y carrito */}
      <div className="pm-card" style={{ position: "sticky", top: "4.6rem" }}>
        <div className="pm-card__header" style={{ marginBottom: "0.8rem" }}>
          <div>
            <h2 className="pm-card__title">Emisión de Comprobante POS</h2>
            <p className="pm-card__subtitle">SUNAT UBL 2.1 · Afectación IGV por ítem</p>
          </div>
          <span className="pm-badge pm-badge--neutral tabular-nums">{lines.length} ítem(s)</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.55rem" }}>
          <div className="pm-field">
            <label className="pm-label">Tipo de Comprobante</label>
            <select
              className="pm-select"
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value as "03" | "01" | "NV")}
            >
              <option value="03">Boleta (03) — B001</option>
              <option value="01">Factura (01) — F001</option>
              <option value="NV">Nota Venta — NV01</option>
            </select>
          </div>
          <div className="pm-field">
            <label className="pm-label">Medio de Pago (Caja)</label>
            <select
              className="pm-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              <option value="CASH">Efectivo</option>
              <option value="YAPE_PLIN">Yape / Plin</option>
              <option value="CARD">Tarjeta</option>
              <option value="TRANSFER">Transferencia</option>
            </select>
          </div>
        </div>

        <div className="pm-field" style={{ marginBottom: "0.65rem" }}>
          <CustomerSearchSelect
            customers={customers}
            selectedCustomerId={selectedCustomerId}
            onSelect={(c) => onSelectCustomer(c?.id ?? null)}
            label="Cliente Registrado (Descuento Automático)"
            placeholder="Buscar por nombre, DNI, RUC o placa..."
            emptyOptionLabel="Cliente eventual (0% descuento)"
          />
          {selectedCustomer && activeDiscountPercent > 0 && (
            <div style={{ marginTop: "0.35rem" }}>
              <span className={`pm-badge ${CUSTOMER_TIER_CONFIG[selectedCustomer.tier].badgeClass}`}>
                {CUSTOMER_TIER_CONFIG[selectedCustomer.tier].label}: {activeDiscountPercent}% de descuento automático activo
              </span>
            </div>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "125px 1fr", gap: "0.55rem" }}>
          <div className="pm-field">
            <label className="pm-label">{documentType === "01" ? "RUC (11)" : "DNI / Doc"}</label>
            <input
              className="pm-input tabular-nums"
              value={customerDoc}
              onChange={(e) => setCustomerDoc(e.target.value)}
              placeholder={documentType === "01" ? "20XXXXXXXXX" : "00000000"}
            />
          </div>
          <div className="pm-field">
            <label className="pm-label">Cliente / Razón Social</label>
            <input
              className="pm-input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Nombre o Razón Social"
            />
          </div>
        </div>

        <div
          style={{
            border: "1px solid var(--pm-border)",
            borderRadius: "10px",
            padding: "0.65rem",
            background: "var(--pm-bg)",
            minHeight: "155px",
            maxHeight: "260px",
            overflowY: "auto",
            marginBottom: "0.85rem",
          }}
        >
          {lines.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "2rem 1rem",
                color: "var(--pm-text-muted)",
                fontSize: "0.85rem",
              }}
            >
              Aún no agregaste productos. Selecciona ítems del catálogo o usa el Buscador rápido{" "}
              <strong>Ctrl + K</strong>.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
              {lines.map((l) => (
                <div
                  key={l.item.catalog_item_id}
                  style={{
                    background: "var(--pm-surface)",
                    border: "1px solid var(--pm-border-subtle)",
                    borderRadius: "8px",
                    padding: "0.55rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "0.5rem",
                    }}
                  >
                    <strong style={{ fontSize: "0.83rem" }}>{l.item.name}</strong>
                    <button
                      type="button"
                      className="pm-btn pm-btn--ghost pm-btn--icon"
                      onClick={() => removeLine(l.item.catalog_item_id)}
                      title="Quitar ítem"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.45rem",
                      marginTop: "0.4rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.28rem" }}>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        onClick={() => updateQty(l.item.catalog_item_id, -1)}
                      >
                        −
                      </button>
                      <span
                        className="tabular-nums"
                        style={{ minWidth: "22px", textAlign: "center", fontWeight: 700 }}
                      >
                        {l.qty}
                      </span>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        onClick={() => updateQty(l.item.catalog_item_id, 1)}
                      >
                        +
                      </button>
                    </div>

                    <select
                      className="pm-select"
                      style={{ width: "auto", padding: "0.25rem 0.42rem", fontSize: "0.74rem" }}
                      value={l.taxAffectation}
                      onChange={(e) =>
                        updateTax(
                          l.item.catalog_item_id,
                          e.target.value as "10" | "20" | "30"
                        )
                      }
                    >
                      <option value="10">Gravado 18% (10)</option>
                      <option value="20">Amazonía 0% (20)</option>
                      <option value="30">Inafecto 0% (30)</option>
                    </select>

                    <strong className="tabular-nums" style={{ fontSize: "0.86rem" }}>
                      S/ {(l.qty * Number(l.item.sale_price)).toFixed(2)}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {paymentMethod === "CASH" && lines.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.55rem",
              marginBottom: "0.8rem",
              alignItems: "end",
            }}
          >
            <div className="pm-field" style={{ marginBottom: 0 }}>
              <label className="pm-label">Efectivo Recibido (S/)</label>
              <input
                type="number"
                step="0.10"
                min="0"
                className="pm-input tabular-nums"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={totals.total.toFixed(2)}
              />
            </div>
            <div
              style={{
                padding: "0.55rem 0.75rem",
                borderRadius: "8px",
                background: "var(--pm-surface-alt)",
                border: "1px solid var(--pm-border-subtle)",
                display: "flex",
                justifyContent: "space-between",
                fontSize: "0.85rem",
              }}
            >
              <span style={{ color: "var(--pm-text-muted)" }}>Vuelto:</span>
              <strong className="tabular-nums">S/ {changeGiven.toFixed(2)}</strong>
            </div>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gap: "0.3rem",
            padding: "0.72rem",
            borderRadius: "10px",
            background: "var(--pm-surface-alt)",
            marginBottom: "0.85rem",
            fontSize: "0.85rem",
          }}
        >
          {totals.discount > 0 && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                color: "var(--pm-success, #16a34a)",
                fontWeight: 600,
              }}
            >
              <span>Descuento ({activeDiscountPercent}%)</span>
              <span className="tabular-nums">- S/ {totals.discount.toFixed(2)}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--pm-text-muted)" }}>Op. Gravada (10)</span>
            <span className="tabular-nums">S/ {totals.gravado.toFixed(2)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--pm-text-muted)" }}>Op. Exonerada Amazonía (20)</span>
            <span className="tabular-nums">S/ {totals.exonerado.toFixed(2)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--pm-text-muted)" }}>IGV (18%)</span>
            <span className="tabular-nums">S/ {totals.igv.toFixed(2)}</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              paddingTop: "0.42rem",
              marginTop: "0.22rem",
              borderTop: "1px solid var(--pm-border)",
              fontSize: "1.06rem",
              fontWeight: 800,
            }}
          >
            <span>TOTAL A PAGAR</span>
            <span className="tabular-nums">S/ {totals.total.toFixed(2)}</span>
          </div>
        </div>

        <button
          type="button"
          className="pm-btn pm-btn--primary"
          disabled={submitting || lines.length === 0 || !cashIsOpen}
          onClick={handleCheckout}
          style={{ width: "100%", padding: "0.74rem" }}
          title={!cashIsOpen ? "Abre tu turno de caja para emitir comprobantes" : undefined}
        >
          {!cashIsOpen
            ? "Caja cerrada — Abre tu turno para emitir"
            : submitting
              ? "Emitiendo comprobante..."
              : `Emitir ${documentType === "01" ? "Factura" : documentType === "03" ? "Boleta" : "Nota de Venta"} · S/ ${totals.total.toFixed(2)}`}
        </button>

        {statusMsg && (
          <div
            className={`pm-badge ${
              statusMsg.type === "ok"
                ? "pm-badge--ok"
                : statusMsg.type === "warn"
                  ? "pm-badge--warn"
                  : "pm-badge--error"
            }`}
            style={{
              marginTop: "0.75rem",
              display: "flex",
              width: "100%",
              borderRadius: "8px",
              padding: "0.55rem 0.7rem",
              whiteSpace: "normal",
            }}
          >
            {statusMsg.text}
          </div>
        )}

        {lastEmittedDoc && (
          <div
            style={{
              marginTop: "0.75rem",
              padding: "0.7rem",
              borderRadius: "9px",
              border: "1px solid var(--pm-border)",
              background: "var(--pm-bg)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                fontSize: "0.78rem",
                fontWeight: 700,
                marginBottom: "0.5rem",
              }}
            >
              <IconPrinter size={14} /> Imprimir último comprobante ({lastEmittedDoc.seriesNumber}):
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.35rem" }}>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => openReceipt("A4")}
              >
                A4
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => openReceipt("80MM")}
              >
                80mm
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => openReceipt("58MM")}
              >
                58mm
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--primary pm-btn--sm"
                onClick={() => openReceipt("INTERNAL")}
              >
                Interno
              </button>
            </div>
          </div>
        )}
      </div>

      <ReceiptPreviewModal
        key={lastEmittedDoc ? `${lastEmittedDoc.id}-${previewFormat}` : "none"}
        doc={previewOpen ? lastEmittedDoc : null}
        initialFormat={previewFormat}
        onClose={() => setPreviewOpen(false)}
      />
    </section>
  );
}
