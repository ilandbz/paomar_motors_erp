import { useState } from "react";
import { OmniboxItem } from "../api/client";
import {
  PaymentMethod,
  SunatDocument,
  WorkOrderCard,
  WorkOrderItem,
} from "../data/demoData";
import { IconPlus, IconPrinter, IconTrash } from "./Icons";
import { ReceiptFormat, ReceiptPreviewModal } from "./ReceiptPreviewModal";
import { WorkOrderIntakeTicketModal } from "./WorkOrderIntakeTicketModal";

interface WorkOrderDetailModalProps {
  order: WorkOrderCard;
  catalog: OmniboxItem[];
  cashIsOpen: boolean;
  cashierUsername: string;
  onClose: () => void;
  onAddItem: (orderId: string, item: WorkOrderItem) => void;
  onRemoveItem: (orderId: string, itemId: string) => void;
  onIssueVoucher: (orderId: string, itemId: string) => void;
  onSettleOrder: (orderId: string, doc: SunatDocument) => void;
  onGoToCash: () => void;
}

export function WorkOrderDetailModal({
  order,
  catalog,
  cashIsOpen,
  cashierUsername,
  onClose,
  onAddItem,
  onRemoveItem,
  onIssueVoucher,
  onSettleOrder,
  onGoToCash,
}: WorkOrderDetailModalProps) {
  const [selectedCatalogId, setSelectedCatalogId] = useState(catalog[0]?.catalog_item_id ?? "");
  const [productQuery, setProductQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [qty, setQty] = useState("1");
  const [customerSupplied, setCustomerSupplied] = useState(false);

  const selectedCatalogItem =
    catalog.find((c) => c.catalog_item_id === selectedCatalogId) ?? null;

  const filteredCatalog = catalog.filter((c) => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.sku.toLowerCase().includes(q) ||
      (c.oem_code ?? "").toLowerCase().includes(q) ||
      (c.vehicle_fitment ?? "").toLowerCase().includes(q)
    );
  });

  const [documentType, setDocumentType] = useState<"03" | "01" | "NV">(
    (order.customerDoc?.length ?? 0) === 11 ? "01" : "03"
  );
  const [customerDoc, setCustomerDoc] = useState(order.customerDoc ?? "00000000");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [emittedDoc, setEmittedDoc] = useState<SunatDocument | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFormat, setPreviewFormat] = useState<ReceiptFormat>("80MM");
  const [intakeTicketOpen, setIntakeTicketOpen] = useState(false);

  const items = order.items ?? [];
  const isBilled = Boolean(order.billedInvoiceNumber);

  const totals = items.reduce(
    (acc, it) => {
      if (it.customerSupplied) return acc;
      const base = it.qty * it.unitPrice;
      const igv = it.taxAffectation === "10" ? base * 0.18 : 0;
      return {
        gravado: acc.gravado + (it.taxAffectation === "10" ? base : 0),
        exonerado: acc.exonerado + (it.taxAffectation === "20" ? base : 0),
        base: acc.base + base,
        igv: acc.igv + igv,
        total: acc.total + base + igv,
      };
    },
    { gravado: 0, exonerado: 0, base: 0, igv: 0, total: 0 }
  );

  const handleAddLine = () => {
    const cat = catalog.find((c) => c.catalog_item_id === selectedCatalogId);
    if (!cat) return;
    const parsedQty = Math.max(0.5, Number(qty) || 1);

    const dispatchMode: WorkOrderItem["dispatchMode"] =
      cat.item_type === "SERVICE"
        ? "SERVICE"
        : cat.workshop_dispatch_mode === "IMMEDIATE_VOUCHER"
          ? "IMMEDIATE_VOUCHER"
          : "RESERVE_ON_APPROVE";

    const newItem: WorkOrderItem = {
      id: `woi-${Date.now()}`,
      catalogItemId: cat.catalog_item_id,
      sku: cat.sku,
      description: cat.name,
      itemType: cat.item_type,
      dispatchMode,
      qty: parsedQty,
      unitPrice: customerSupplied ? 0 : Number(cat.sale_price),
      taxAffectation: cat.default_tax_affectation,
      customerSupplied,
      stockReserved: !customerSupplied && dispatchMode === "RESERVE_ON_APPROVE",
      voucherIssued: false,
    };

    onAddItem(order.id, newItem);
    setQty("1");
    setProductQuery("");
    setDropdownOpen(false);
    setCustomerSupplied(false);
    setStatusMsg({
      type: "ok",
      text: customerSupplied
        ? `Registrado "${cat.name}" como traído por el cliente (no mueve stock ni se cobra).`
        : dispatchMode === "RESERVE_ON_APPROVE"
          ? `Repuesto "${cat.name}" agregado y reservado en almacén.`
          : dispatchMode === "IMMEDIATE_VOUCHER"
            ? `Lubricante/consumible "${cat.name}" agregado. Emite su Vale de Consumo al entregar al mecánico.`
            : `Servicio "${cat.name}" agregado a la orden.`,
    });
  };

  const handleSettle = () => {
    if (!cashIsOpen) {
      setStatusMsg({
        type: "error",
        text: "Tu turno de caja está cerrado. Abre la caja antes de facturar la Orden de Trabajo.",
      });
      return;
    }
    if (items.length === 0) {
      setStatusMsg({
        type: "error",
        text: "Agrega al menos un servicio o repuesto antes de emitir el comprobante.",
      });
      return;
    }
    if (documentType === "01" && customerDoc.trim().length !== 11) {
      setStatusMsg({
        type: "error",
        text: "Para Factura Electrónica (01) el RUC del cliente debe tener 11 dígitos.",
      });
      return;
    }

    const series = documentType === "01" ? "F001" : documentType === "03" ? "B001" : "NV01";
    const correlative = Math.floor(Date.now() / 1000) % 100000;
    const seriesNumber = `${series}-${String(correlative).padStart(6, "0")}`;

    const billableLines = items.filter((it) => !it.customerSupplied);
    const taxSummary: SunatDocument["taxSummary"] =
      totals.gravado > 0 && totals.exonerado > 0
        ? "Mixto (10 + 20)"
        : totals.exonerado > 0
          ? "Exonerado Amazonía (20)"
          : "Gravado (10)";

    const doc: SunatDocument = {
      id: `doc-ot-${Date.now()}`,
      issuedAt: "Ahora",
      documentType,
      seriesNumber,
      customerDoc: customerDoc.trim() || "00000000",
      customerName: order.customerName,
      paymentMethod,
      cashierName: cashierUsername,
      subtotal: Number(totals.base.toFixed(2)),
      igv: Number(totals.igv.toFixed(2)),
      total: Number(totals.total.toFixed(2)),
      taxSummary,
      sunatStatus: documentType === "NV" ? "ACCEPTED" : "QUEUED_OUTBOX",
      lines: billableLines.map((it) => ({
        name: it.description,
        qty: it.qty,
        unitPrice: it.unitPrice,
        taxAffectation: it.taxAffectation,
      })),
    };

    onSettleOrder(order.id, doc);
    setEmittedDoc(doc);
    setStatusMsg({
      type: "ok",
      text: `OT ${order.orderNumber} facturada con ${seriesNumber} (S/ ${doc.total.toFixed(2)}). Kardex, Caja y SUNAT actualizados sin doble descuento.`,
    });
  };

  return (
    <div
      className="pm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle de ${order.orderNumber}`}
      onClick={onClose}
    >
      <div
        className="pm-modal"
        style={{ maxWidth: "820px", maxHeight: "90vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pm-card__header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <span className="pm-plate">{order.plate}</span>
              <h2 className="pm-card__title" style={{ margin: 0 }}>
                {order.orderNumber} · {order.vehicle}
              </h2>
              {isBilled && (
                <span className="pm-badge pm-badge--ok">
                  Facturada: {order.billedInvoiceNumber}
                </span>
              )}
            </div>
            <p className="pm-card__subtitle" style={{ marginTop: "0.25rem" }}>
              Cliente: <strong>{order.customerName}</strong> · Técnico: {order.technician} ·{" "}
              {order.mileageKm.toLocaleString()} km
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
            <button
              type="button"
              className="pm-btn pm-btn--ghost pm-btn--sm"
              onClick={() => setIntakeTicketOpen(true)}
            >
              <IconPrinter size={14} /> Ticket de Ingreso
            </button>
            <button type="button" className="pm-btn pm-btn--ghost pm-btn--sm" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </div>

        {/* Agregar ítem (repuesto, lubricante o servicio) */}
        {!isBilled && (
          <div
            style={{
              padding: "0.85rem",
              borderRadius: "10px",
              border: "1px solid var(--pm-border)",
              background: "var(--pm-surface-alt)",
              marginBottom: "1rem",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: "0.85rem", marginBottom: "0.55rem" }}>
              Agregar Servicio, Repuesto o Lubricante a la OT
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 90px auto", gap: "0.55rem", alignItems: "end" }}>
              <div style={{ position: "relative" }}>
                <label className="pm-label">Buscar Repuesto, Lubricante o Servicio (Nombre, SKU, OEM o Vehículo)</label>
                <input
                  type="text"
                  className="pm-input"
                  placeholder="Ej. Filtro Hilux, 15W40, pastillas, embrague, mantenimiento..."
                  value={
                    dropdownOpen
                      ? productQuery
                      : selectedCatalogItem
                        ? `${selectedCatalogItem.name} — S/ ${Number(selectedCatalogItem.sale_price).toFixed(2)}`
                        : productQuery
                  }
                  onFocus={() => {
                    setProductQuery("");
                    setDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    setProductQuery(e.target.value);
                    setDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && filteredCatalog.length > 0) {
                      e.preventDefault();
                      setSelectedCatalogId(filteredCatalog[0].catalog_item_id);
                      setProductQuery("");
                      setDropdownOpen(false);
                    } else if (e.key === "Escape") {
                      setDropdownOpen(false);
                    }
                  }}
                  onBlur={() => {
                    setTimeout(() => setDropdownOpen(false), 160);
                  }}
                />
                {dropdownOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      zIndex: 30,
                      marginTop: "0.25rem",
                      maxHeight: "230px",
                      overflowY: "auto",
                      background: "var(--pm-surface)",
                      border: "1px solid var(--pm-border)",
                      borderRadius: "9px",
                      boxShadow: "0 12px 28px rgba(0, 0, 0, 0.22)",
                    }}
                  >
                    {filteredCatalog.length === 0 ? (
                      <div
                        style={{
                          padding: "0.75rem",
                          fontSize: "0.82rem",
                          color: "var(--pm-text-muted)",
                          textAlign: "center",
                        }}
                      >
                        No se encontraron productos para &ldquo;{productQuery}&rdquo;
                      </div>
                    ) : (
                      filteredCatalog.map((c) => {
                        const isSelected = c.catalog_item_id === selectedCatalogId;
                        return (
                          <button
                            key={c.catalog_item_id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedCatalogId(c.catalog_item_id);
                              setProductQuery("");
                              setDropdownOpen(false);
                            }}
                            style={{
                              width: "100%",
                              textAlign: "left",
                              padding: "0.55rem 0.75rem",
                              border: "none",
                              borderBottom: "1px solid var(--pm-border-subtle)",
                              background: isSelected ? "var(--pm-surface-alt)" : "transparent",
                              color: "var(--pm-text)",
                              cursor: "pointer",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "0.5rem",
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 600, fontSize: "0.83rem" }}>{c.name}</div>
                              <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                                {c.sku}
                                {c.oem_code ? ` · OEM: ${c.oem_code}` : ""}
                                {c.item_type === "SERVICE"
                                  ? " · Servicio"
                                  : ` · Disp: ${Number(c.available_qty)}`}
                              </div>
                            </div>
                            <strong className="tabular-nums" style={{ fontSize: "0.84rem", whiteSpace: "nowrap" }}>
                              S/ {Number(c.sale_price).toFixed(2)}
                            </strong>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="pm-label">Cant.</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  className="pm-input tabular-nums"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
              </div>
              <button type="button" className="pm-btn pm-btn--primary" onClick={handleAddLine}>
                <IconPlus size={15} /> Agregar
              </button>
            </div>
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                marginTop: "0.55rem",
                fontSize: "0.78rem",
                color: "var(--pm-text-muted)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={customerSupplied}
                onChange={(e) => setCustomerSupplied(e.target.checked)}
              />
              Repuesto traído por el cliente (no descuenta stock ni se cobra en el comprobante)
            </label>
          </div>
        )}

        {/* Tabla de ítems de la OT */}
        <div className="pm-table-wrap" style={{ marginBottom: "1rem" }}>
          <table className="pm-table">
            <thead>
              <tr>
                <th>Descripción</th>
                <th>Despacho / Almacén</th>
                <th>Cant.</th>
                <th>P. Unit</th>
                <th>Subtotal</th>
                {!isBilled && <th>Acción</th>}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={isBilled ? 5 : 6}
                    style={{ textAlign: "center", padding: "1.2rem", color: "var(--pm-text-muted)" }}
                  >
                    Aún no hay repuestos ni servicios cargados en esta OT.
                  </td>
                </tr>
              ) : (
                items.map((it) => (
                  <tr key={it.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: "0.84rem" }}>{it.description}</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--pm-text-muted)" }}>
                        {it.sku ? `${it.sku} · ` : ""}
                        {it.taxAffectation === "20" ? "Exonerado Amazonía (20)" : "Gravado IGV (10)"}
                      </div>
                    </td>
                    <td>
                      {it.customerSupplied ? (
                        <span className="pm-badge pm-badge--neutral">Traído por cliente</span>
                      ) : it.dispatchMode === "SERVICE" ? (
                        <span className="pm-badge pm-badge--info">Mano de Obra</span>
                      ) : it.dispatchMode === "IMMEDIATE_VOUCHER" ? (
                        it.voucherIssued ? (
                          <span className="pm-badge pm-badge--ok">
                            Vale {it.voucherNumber ?? "Emitido"} (Ya descontado)
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="pm-btn pm-btn--ghost pm-btn--sm"
                            disabled={isBilled}
                            onClick={() => onIssueVoucher(order.id, it.id)}
                          >
                            Emitir Vale de Consumo
                          </button>
                        )
                      ) : (
                        <span className="pm-badge pm-badge--brand">
                          {isBilled ? "Despachado en Factura" : "Reservado en Almacén"}
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums">{it.qty}</td>
                    <td className="tabular-nums">S/ {it.unitPrice.toFixed(2)}</td>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>
                      S/ {(it.qty * it.unitPrice).toFixed(2)}
                    </td>
                    {!isBilled && (
                      <td>
                        <button
                          type="button"
                          className="pm-btn pm-btn--ghost pm-btn--icon"
                          disabled={it.voucherIssued}
                          title={
                            it.voucherIssued
                              ? "No se puede eliminar un ítem con Vale de Consumo ya emitido"
                              : "Quitar ítem"
                          }
                          onClick={() => onRemoveItem(order.id, it.id)}
                        >
                          <IconTrash size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Liquidación y emisión de comprobante único */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 290px",
            gap: "1rem",
            padding: "0.9rem",
            borderRadius: "10px",
            border: "1px solid var(--pm-border)",
            background: "var(--pm-surface-alt)",
          }}
        >
          <div style={{ display: "grid", gap: "0.6rem" }}>
            <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>
              Liquidación y Comprobante Único (Servicios + Repuestos)
            </div>
            {!cashIsOpen && !isBilled && (
              <div
                className="pm-badge pm-badge--warn"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.5rem 0.7rem",
                  borderRadius: "8px",
                  width: "100%",
                }}
              >
                <span>Caja cerrada. Ábrela para facturar esta OT.</span>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost pm-btn--sm"
                  onClick={() => {
                    onClose();
                    onGoToCash();
                  }}
                >
                  Ir a Caja
                </button>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem" }}>
              <div>
                <label className="pm-label">Comprobante</label>
                <select
                  className="pm-select"
                  disabled={isBilled}
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value as "03" | "01" | "NV")}
                >
                  <option value="03">Boleta (03)</option>
                  <option value="01">Factura (01)</option>
                  <option value="NV">Nota de Venta</option>
                </select>
              </div>
              <div>
                <label className="pm-label">{documentType === "01" ? "RUC (11)" : "DNI / Doc"}</label>
                <input
                  className="pm-input tabular-nums"
                  disabled={isBilled}
                  value={customerDoc}
                  onChange={(e) => setCustomerDoc(e.target.value)}
                />
              </div>
              <div>
                <label className="pm-label">Medio de Pago</label>
                <select
                  className="pm-select"
                  disabled={isBilled}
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
          </div>

          <div style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--pm-text-muted)" }}>Op. Gravada (10)</span>
              <span className="tabular-nums">S/ {totals.gravado.toFixed(2)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--pm-text-muted)" }}>Exonerado Amazonía (20)</span>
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
                paddingTop: "0.4rem",
                marginTop: "0.2rem",
                borderTop: "1px solid var(--pm-border)",
                fontSize: "1rem",
                fontWeight: 800,
              }}
            >
              <span>TOTAL OT</span>
              <span className="tabular-nums">S/ {totals.total.toFixed(2)}</span>
            </div>

            {!isBilled ? (
              <button
                type="button"
                className="pm-btn pm-btn--primary"
                disabled={!cashIsOpen || items.length === 0}
                onClick={handleSettle}
                style={{ width: "100%", marginTop: "0.35rem" }}
              >
                {!cashIsOpen
                  ? "Caja cerrada — Abre tu turno"
                  : `Emitir ${documentType === "01" ? "Factura" : documentType === "03" ? "Boleta" : "Nota de Venta"} · S/ ${totals.total.toFixed(2)}`}
              </button>
            ) : (
              emittedDoc && (
                <button
                  type="button"
                  className="pm-btn pm-btn--primary pm-btn--sm"
                  onClick={() => {
                    setPreviewFormat("80MM");
                    setPreviewOpen(true);
                  }}
                  style={{ width: "100%", marginTop: "0.35rem" }}
                >
                  <IconPrinter size={14} /> Imprimir {emittedDoc.seriesNumber}
                </button>
              )
            )}
          </div>
        </div>

        {statusMsg && (
          <div
            className={`pm-badge ${statusMsg.type === "ok" ? "pm-badge--ok" : "pm-badge--error"}`}
            style={{
              marginTop: "0.75rem",
              display: "flex",
              width: "100%",
              padding: "0.55rem 0.75rem",
              borderRadius: "8px",
              whiteSpace: "normal",
            }}
          >
            {statusMsg.text}
          </div>
        )}
      </div>

      <ReceiptPreviewModal
        key={emittedDoc ? `${emittedDoc.id}-${previewFormat}` : "none"}
        doc={previewOpen ? emittedDoc : null}
        initialFormat={previewFormat}
        onClose={() => setPreviewOpen(false)}
      />

      {intakeTicketOpen && (
        <WorkOrderIntakeTicketModal
          order={order}
          onClose={() => setIntakeTicketOpen(false)}
        />
      )}
    </div>
  );
}
