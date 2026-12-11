import { useState } from "react";
import { OmniboxItem } from "../api/client";
import {
  CustomerProfile,
  QuotationLine,
  QuotationRecord,
} from "../data/demoData";
import { CustomerSearchSelect } from "./CustomerSearchSelect";
import { IconPlus, IconPos, IconReceipt, IconTrash, IconWrench } from "./Icons";

interface QuotationsViewProps {
  quotations: QuotationRecord[];
  customers: CustomerProfile[];
  catalog: OmniboxItem[];
  onCreateQuotation: (q: QuotationRecord) => void;
  onConvertToPos: (q: QuotationRecord) => void;
  onConvertToWorkOrder: (q: QuotationRecord) => void;
}

export function QuotationsView({
  quotations,
  customers,
  catalog,
  onCreateQuotation,
  onConvertToPos,
  onConvertToWorkOrder,
}: QuotationsViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form nueva cotización
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [customerName, setCustomerName] = useState("");
  const [customerDoc, setCustomerDoc] = useState("00000000");
  const [customerPhone, setCustomerPhone] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [vehicleLabel, setVehicleLabel] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<QuotationLine[]>([]);

  // Buscador producto
  const [productQuery, setProductQuery] = useState("");
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState(catalog[0]?.catalog_item_id ?? "");
  const [lineQty, setLineQty] = useState("1");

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

  const handleSelectCustomer = (custId: string) => {
    setSelectedCustomerId(custId);
    const c = customers.find((x) => x.id === custId);
    if (c) {
      setCustomerName(c.name);
      setCustomerDoc(c.docNumber);
      setCustomerPhone(c.phone);
      setDiscountPercent(c.discountPercent);
      if (c.vehicles.length > 0) {
        setVehiclePlate(c.vehicles[0].plate);
        setVehicleLabel(`${c.vehicles[0].brandModel} ${c.vehicles[0].year}`);
      } else {
        setVehiclePlate("");
        setVehicleLabel("");
      }
    } else {
      setCustomerName("");
      setCustomerDoc("00000000");
      setCustomerPhone("");
      setDiscountPercent(0);
      setVehiclePlate("");
      setVehicleLabel("");
    }
  };

  const handleAddLine = () => {
    const item = catalog.find((c) => c.catalog_item_id === selectedCatalogId);
    if (!item) return;
    const qty = Math.max(0.5, Number(lineQty) || 1);

    setLines((prev) => {
      const existing = prev.find((l) => l.catalogItemId === item.catalog_item_id);
      if (existing) {
        return prev.map((l) =>
          l.catalogItemId === item.catalog_item_id ? { ...l, qty: l.qty + qty } : l
        );
      }
      return [
        ...prev,
        {
          catalogItemId: item.catalog_item_id,
          sku: item.sku,
          name: item.name,
          itemType: item.item_type,
          qty,
          unitPrice: Number(item.sale_price),
          taxAffectation: item.default_tax_affectation,
        },
      ];
    });
    setLineQty("1");
    setProductQuery("");
    setProductDropdownOpen(false);
  };

  const draftTotal = lines.reduce((sum, l) => {
    const base = l.qty * l.unitPrice * (1 - discountPercent / 100);
    const igv = l.taxAffectation === "10" ? base * 0.18 : 0;
    return sum + base + igv;
  }, 0);

  const handleSaveQuotation = () => {
    if (!customerName.trim() || lines.length === 0) return;
    const code = `COT-2026-00${42 + quotations.length}`;
    const newQ: QuotationRecord = {
      id: `cot-${Date.now()}`,
      code,
      createdAt: "Ahora",
      validUntil: "Válida 7 días",
      customerId: selectedCustomerId || undefined,
      customerDoc: customerDoc.trim() || "00000000",
      customerName: customerName.trim().toUpperCase(),
      customerPhone: customerPhone.trim() || undefined,
      vehiclePlate: vehiclePlate.trim().toUpperCase() || undefined,
      vehicleLabel: vehicleLabel.trim() || undefined,
      discountPercent,
      total: Number(draftTotal.toFixed(2)),
      status: "OPEN",
      notes: notes.trim() || undefined,
      lines,
    };
    onCreateQuotation(newQ);
    setShowModal(false);
    setSelectedCustomerId("");
    setCustomerName("");
    setCustomerDoc("00000000");
    setCustomerPhone("");
    setVehiclePlate("");
    setVehicleLabel("");
    setDiscountPercent(0);
    setNotes("");
    setLines([]);
    setFeedback(`Cotización ${newQ.code} creada por S/ ${newQ.total.toFixed(2)}.`);
  };

  const openWhatsApp = (q: QuotationRecord) => {
    const cleanPhone = (q.customerPhone ?? "").replace(/\D/g, "");
    const phonePrefix = cleanPhone ? `51${cleanPhone}` : "";
    const itemsText = q.lines
      .map((l) => `• ${l.qty}x ${l.name} (S/ ${(l.qty * l.unitPrice).toFixed(2)})`)
      .join("\n");
    const msg = `Hola ${q.customerName}, le enviamos su cotización *${q.code}* de *Paomar Motor's E.I.R.L.*${
      q.vehiclePlate ? ` (Placa ${q.vehiclePlate})` : ""
    }:\n\n${itemsText}\n\n*TOTAL ESTIMADO: S/ ${q.total.toFixed(2)}*${
      q.discountPercent > 0 ? ` (incluye ${q.discountPercent}% desc.)` : ""
    }\n${q.validUntil}.`;
    window.open(`https://wa.me/${phonePrefix}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const openCount = quotations.filter((q) => q.status === "OPEN").length;
  const convertedCount = quotations.filter((q) => q.status !== "OPEN").length;
  const openAmount = quotations
    .filter((q) => q.status === "OPEN")
    .reduce((s, q) => s + q.total, 0);

  return (
    <section aria-label="Cotizaciones y Proformas" style={{ display: "grid", gap: "1rem" }}>
      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Cotizaciones Emitidas</span>
            <IconReceipt size={16} />
          </div>
          <div className="pm-kpi__value tabular-nums">{quotations.length}</div>
          <span className="pm-badge pm-badge--info">Proformas de mostrador y taller</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Pendientes de Aprobación</span>
          </div>
          <div className="pm-kpi__value tabular-nums">{openCount}</div>
          <span className="pm-badge pm-badge--warn">S/ {openAmount.toFixed(2)} en seguimiento</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Convertidas a Venta / OT</span>
          </div>
          <div className="pm-kpi__value tabular-nums">{convertedCount}</div>
          <span className="pm-badge pm-badge--ok">Sin volver a digitar ítems</span>
        </div>
      </div>

      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Cotizaciones / Proformas Convertibles</h2>
            <p className="pm-card__subtitle">
              Envía presupuestos por WhatsApp y conviértelos en 1 clic a Venta POS o a Orden de Taller cuando el cliente apruebe.
            </p>
          </div>
          <button
            type="button"
            className="pm-btn pm-btn--primary"
            onClick={() => setShowModal(true)}
          >
            <IconPlus size={15} /> Nueva Cotización
          </button>
        </div>

        {feedback && (
          <div
            className="pm-badge pm-badge--ok"
            style={{
              display: "flex",
              justifyContent: "space-between",
              width: "100%",
              padding: "0.55rem 0.75rem",
              borderRadius: "8px",
              marginBottom: "0.8rem",
            }}
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              style={{ background: "transparent", border: "none", color: "inherit", fontWeight: 700, cursor: "pointer" }}
            >
              ✕
            </button>
          </div>
        )}

        <div className="pm-table-wrap">
          <table className="pm-table">
            <thead>
              <tr>
                <th>Código / Fecha</th>
                <th>Cliente / Vehículo</th>
                <th>Ítems</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {quotations.map((q) => (
                <tr key={q.id}>
                  <td>
                    <strong>{q.code}</strong>
                    <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                      {q.createdAt} · {q.validUntil}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{q.customerName}</div>
                    <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                      Doc: {q.customerDoc}
                      {q.vehiclePlate ? ` · Placa: ${q.vehiclePlate}` : ""}
                    </div>
                  </td>
                  <td style={{ fontSize: "0.8rem" }}>
                    {q.lines.length} ítem(s)
                    {q.discountPercent > 0 && (
                      <span className="pm-badge pm-badge--ok" style={{ marginLeft: "0.35rem" }}>
                        -{q.discountPercent}%
                      </span>
                    )}
                  </td>
                  <td className="tabular-nums" style={{ fontWeight: 700 }}>
                    S/ {q.total.toFixed(2)}
                  </td>
                  <td>
                    {q.status === "OPEN" ? (
                      <span className="pm-badge pm-badge--warn">Pendiente</span>
                    ) : q.status === "CONVERTED_POS" ? (
                      <span className="pm-badge pm-badge--ok">Pasada a POS</span>
                    ) : (
                      <span className="pm-badge pm-badge--info">Convertida a OT</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        onClick={() => openWhatsApp(q)}
                      >
                        WhatsApp
                      </button>
                      {q.status === "OPEN" && (
                        <>
                          <button
                            type="button"
                            className="pm-btn pm-btn--primary pm-btn--sm"
                            onClick={() => onConvertToPos(q)}
                          >
                            <IconPos size={13} /> Pasar a POS
                          </button>
                          <button
                            type="button"
                            className="pm-btn pm-btn--ghost pm-btn--sm"
                            onClick={() => onConvertToWorkOrder(q)}
                          >
                            <IconWrench size={13} /> Crear OT
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nueva Cotización */}
      {showModal && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Nueva Cotización"
          onClick={() => setShowModal(false)}
        >
          <div
            className="pm-modal"
            style={{ maxWidth: "760px", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-card__header">
              <div>
                <h3 className="pm-card__title">Nueva Cotización / Proforma</h3>
                <p className="pm-card__subtitle">
                  Selecciona un cliente registrado para aplicar su descuento automático y agrega repuestos o servicios.
                </p>
              </div>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setShowModal(false)}
              >
                Cerrar
              </button>
            </div>

            <div style={{ display: "grid", gap: "0.8rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: "0.6rem" }}>
                <CustomerSearchSelect
                  customers={customers}
                  selectedCustomerId={selectedCustomerId || null}
                  onSelect={(c) => handleSelectCustomer(c?.id ?? "")}
                  label="Buscar Cliente Registrado (Nombre, DNI, RUC o Placa)"
                  emptyOptionLabel="Cliente nuevo / manual (0% descuento)"
                />
                <div>
                  <label className="pm-label">Descuento (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    className="pm-input tabular-nums"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 140px 140px", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Nombre / Razón Social *</label>
                  <input
                    className="pm-input"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nombre del cliente"
                  />
                </div>
                <div>
                  <label className="pm-label">DNI / RUC</label>
                  <input
                    className="pm-input tabular-nums"
                    value={customerDoc}
                    onChange={(e) => setCustomerDoc(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Placa (opcional)</label>
                  <input
                    className="pm-input"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                    placeholder="X3K-842"
                  />
                </div>
              </div>

              {/* Buscador de producto/servicio */}
              <div
                style={{
                  padding: "0.75rem",
                  borderRadius: "10px",
                  border: "1px solid var(--pm-border)",
                  background: "var(--pm-surface-alt)",
                  display: "grid",
                  gridTemplateColumns: "1fr 85px auto",
                  gap: "0.5rem",
                  alignItems: "end",
                }}
              >
                <div style={{ position: "relative" }}>
                  <label className="pm-label">Buscar Repuesto, Lubricante o Servicio</label>
                  <input
                    className="pm-input"
                    placeholder="Ej. Filtro Hilux, 15W40, mantenimiento..."
                    value={
                      productDropdownOpen
                        ? productQuery
                        : selectedCatalogItem
                          ? `${selectedCatalogItem.name} — S/ ${Number(selectedCatalogItem.sale_price).toFixed(2)}`
                          : productQuery
                    }
                    onFocus={() => {
                      setProductQuery("");
                      setProductDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      setProductQuery(e.target.value);
                      setProductDropdownOpen(true);
                    }}
                    onBlur={() => setTimeout(() => setProductDropdownOpen(false), 160)}
                  />
                  {productDropdownOpen && (
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        zIndex: 30,
                        marginTop: "0.2rem",
                        maxHeight: "200px",
                        overflowY: "auto",
                        background: "var(--pm-surface)",
                        border: "1px solid var(--pm-border)",
                        borderRadius: "8px",
                        boxShadow: "0 10px 24px rgba(0,0,0,0.22)",
                      }}
                    >
                      {filteredCatalog.map((c) => (
                        <button
                          key={c.catalog_item_id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSelectedCatalogId(c.catalog_item_id);
                            setProductQuery("");
                            setProductDropdownOpen(false);
                          }}
                          style={{
                            width: "100%",
                            textAlign: "left",
                            padding: "0.5rem 0.7rem",
                            border: "none",
                            borderBottom: "1px solid var(--pm-border-subtle)",
                            background: "transparent",
                            color: "var(--pm-text)",
                            cursor: "pointer",
                            display: "flex",
                            justifyContent: "space-between",
                          }}
                        >
                          <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>{c.name}</span>
                          <strong className="tabular-nums" style={{ fontSize: "0.82rem" }}>
                            S/ {Number(c.sale_price).toFixed(2)}
                          </strong>
                        </button>
                      ))}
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
                    value={lineQty}
                    onChange={(e) => setLineQty(e.target.value)}
                  />
                </div>
                <button type="button" className="pm-btn pm-btn--primary" onClick={handleAddLine}>
                  <IconPlus size={14} /> Agregar
                </button>
              </div>

              {lines.length > 0 && (
                <div className="pm-table-wrap">
                  <table className="pm-table">
                    <thead>
                      <tr>
                        <th>Ítem</th>
                        <th>Cant.</th>
                        <th>P. Unit</th>
                        <th>Subtotal</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((l) => (
                        <tr key={l.catalogItemId}>
                          <td>{l.name}</td>
                          <td className="tabular-nums">{l.qty}</td>
                          <td className="tabular-nums">S/ {l.unitPrice.toFixed(2)}</td>
                          <td className="tabular-nums" style={{ fontWeight: 700 }}>
                            S/ {(l.qty * l.unitPrice).toFixed(2)}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="pm-btn pm-btn--ghost pm-btn--icon"
                              onClick={() =>
                                setLines((prev) =>
                                  prev.filter((x) => x.catalogItemId !== l.catalogItemId)
                                )
                              }
                            >
                              <IconTrash size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong className="tabular-nums" style={{ fontSize: "1rem" }}>
                  Total Cotización (inc. IGV/Desc.): S/ {draftTotal.toFixed(2)}
                </strong>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost"
                    onClick={() => setShowModal(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="pm-btn pm-btn--primary"
                    disabled={!customerName.trim() || lines.length === 0}
                    onClick={handleSaveQuotation}
                  >
                    Guardar Cotización
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
