import { useState } from "react";
import { OmniboxItem } from "../api/client";
import {
  PurchaseInvoice,
  PurchaseInvoiceLine,
  SupplierProfile,
} from "../data/demoData";
import { IconBoxes, IconPlus, IconTrash } from "./Icons";

interface PurchasesViewProps {
  suppliers: SupplierProfile[];
  purchases: PurchaseInvoice[];
  catalog: OmniboxItem[];
  onAddSupplier: (supplier: SupplierProfile) => void;
  onRecordPurchase: (purchase: PurchaseInvoice) => void;
  onMarkPurchasePaid: (purchaseId: string) => void;
}

export function PurchasesView({
  suppliers,
  purchases,
  catalog,
  onAddSupplier,
  onRecordPurchase,
  onMarkPurchasePaid,
}: PurchasesViewProps) {
  const [subTab, setSubTab] = useState<"invoices" | "suppliers">("invoices");
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form: nueva factura de compra
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [paymentCondition, setPaymentCondition] = useState<"CONTADO" | "CREDITO_15" | "CREDITO_30">("CONTADO");
  const [purchaseNotes, setPurchaseNotes] = useState("");
  const [lines, setLines] = useState<PurchaseInvoiceLine[]>([]);

  // Buscador de producto en modal de compra
  const physicalCatalog = catalog.filter((c) => c.item_type !== "SERVICE");
  const [productQuery, setProductQuery] = useState("");
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState(
    physicalCatalog[0]?.catalog_item_id ?? ""
  );
  const [lineQty, setLineQty] = useState("10");
  const [lineUnitCost, setLineUnitCost] = useState("");

  // Form: nuevo proveedor
  const [supRuc, setSupRuc] = useState("");
  const [supName, setSupName] = useState("");
  const [supContact, setSupContact] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supEmail, setSupEmail] = useState("");
  const [supSpecialty, setSupSpecialty] = useState("");

  const selectedCatalogItem =
    physicalCatalog.find((c) => c.catalog_item_id === selectedCatalogId) ?? null;

  const filteredCatalog = physicalCatalog.filter((c) => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.sku.toLowerCase().includes(q) ||
      (c.oem_code ?? "").toLowerCase().includes(q)
    );
  });

  const totalPurchasesAmount = purchases.reduce((s, p) => s + p.totalAmount, 0);
  const pendingPayables = purchases
    .filter((p) => p.paymentStatus === "PENDING")
    .reduce((s, p) => s + p.totalAmount, 0);
  const totalUnitsReceived = purchases.reduce(
    (s, p) => s + p.lines.reduce((acc, l) => acc + l.qty, 0),
    0
  );

  const handleAddLine = () => {
    const item = physicalCatalog.find((c) => c.catalog_item_id === selectedCatalogId);
    if (!item) return;
    const qty = Math.max(0.5, Number(lineQty) || 1);
    const defaultCost = Number((Number(item.sale_price) * 0.68).toFixed(2));
    const unitCost = lineUnitCost.trim() ? Math.max(0.1, Number(lineUnitCost)) : defaultCost;

    setLines((prev) => {
      const existing = prev.find((l) => l.catalogItemId === item.catalog_item_id);
      if (existing) {
        return prev.map((l) =>
          l.catalogItemId === item.catalog_item_id
            ? { ...l, qty: l.qty + qty, unitCost }
            : l
        );
      }
      return [
        ...prev,
        {
          catalogItemId: item.catalog_item_id,
          sku: item.sku,
          name: item.name,
          qty,
          unitCost,
        },
      ];
    });
    setLineQty("10");
    setLineUnitCost("");
    setProductQuery("");
    setProductDropdownOpen(false);
  };

  const handleSavePurchase = () => {
    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!supplier || !invoiceNumber.trim() || lines.length === 0) return;

    const totalAmount = lines.reduce((sum, l) => sum + l.qty * l.unitCost, 0);
    const newPurchase: PurchaseInvoice = {
      id: `pur-${Date.now()}`,
      date: "Ahora",
      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierRuc: supplier.ruc,
      invoiceNumber: invoiceNumber.trim().toUpperCase(),
      paymentCondition,
      paymentStatus: paymentCondition === "CONTADO" ? "PAID" : "PENDING",
      totalAmount: Number(totalAmount.toFixed(2)),
      notes: purchaseNotes.trim() || undefined,
      lines,
    };

    onRecordPurchase(newPurchase);
    setShowPurchaseModal(false);
    setInvoiceNumber("");
    setPurchaseNotes("");
    setLines([]);
    setFeedback(
      `Factura ${newPurchase.invoiceNumber} registrada (S/ ${newPurchase.totalAmount.toFixed(2)}). Stock y Kardex actualizados.`
    );
  };

  const handleSaveSupplier = () => {
    if (!supRuc.trim() || !supName.trim()) return;
    const newSup: SupplierProfile = {
      id: `sup-${Date.now()}`,
      ruc: supRuc.trim(),
      name: supName.trim().toUpperCase(),
      contactName: supContact.trim() || "Ventas",
      phone: supPhone.trim() || "—",
      email: supEmail.trim() || undefined,
      specialty: supSpecialty.trim() || "Repuestos y lubricantes",
    };
    onAddSupplier(newSup);
    setSupplierId(newSup.id);
    setShowSupplierModal(false);
    setSupRuc("");
    setSupName("");
    setSupContact("");
    setSupPhone("");
    setSupEmail("");
    setSupSpecialty("");
    setFeedback(`Proveedor ${newSup.name} agregado al directorio.`);
  };

  const draftTotal = lines.reduce((sum, l) => sum + l.qty * l.unitCost, 0);

  return (
    <section aria-label="Compras a Proveedores e Ingreso de Mercadería" style={{ display: "grid", gap: "1rem" }}>
      {/* KPIs */}
      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Compras Registradas</span>
            <IconBoxes size={16} />
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalPurchasesAmount.toFixed(2)}</div>
          <span className="pm-badge pm-badge--info">{purchases.length} factura(s)</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Cuentas por Pagar</span>
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {pendingPayables.toFixed(2)}</div>
          <span className={`pm-badge ${pendingPayables > 0 ? "pm-badge--warn" : "pm-badge--ok"}`}>
            {pendingPayables > 0 ? "Facturas a crédito pendientes" : "Sin deuda pendiente"}
          </span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Proveedores Activos</span>
          </div>
          <div className="pm-kpi__value tabular-nums">{suppliers.length}</div>
          <span className="pm-badge pm-badge--neutral">Directorio verificado</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Unidades Ingresadas</span>
          </div>
          <div className="pm-kpi__value tabular-nums">{totalUnitsReceived}</div>
          <span className="pm-badge pm-badge--ok">Sincronizado con Kardex</span>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Compras a Proveedores e Ingreso a Almacén</h2>
            <p className="pm-card__subtitle">
              Cada factura de compra ingresa el stock automáticamente al Almacén Central y registra el movimiento en Kardex.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${subTab === "invoices" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setSubTab("invoices")}
            >
              Facturas de Compra ({purchases.length})
            </button>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${subTab === "suppliers" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setSubTab("suppliers")}
            >
              Proveedores ({suppliers.length})
            </button>
            <button
              type="button"
              className="pm-btn pm-btn--primary pm-btn--sm"
              onClick={() =>
                subTab === "suppliers" ? setShowSupplierModal(true) : setShowPurchaseModal(true)
              }
            >
              <IconPlus size={14} />{" "}
              {subTab === "suppliers" ? "Nuevo Proveedor" : "Registrar Compra"}
            </button>
          </div>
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
              marginBottom: "0.85rem",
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

        {subTab === "invoices" ? (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Fecha / Factura</th>
                  <th>Proveedor</th>
                  <th>Ítems Ingresados</th>
                  <th>Condición / Estado</th>
                  <th>Total</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.invoiceNumber}</strong>
                      <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>{p.date}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.supplierName}</div>
                      <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                        RUC {p.supplierRuc}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: "0.8rem" }}>
                        {p.lines.map((l) => `${l.qty}x ${l.sku}`).join(" · ")}
                      </div>
                      {p.notes && (
                        <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>{p.notes}</div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`pm-badge ${
                          p.paymentStatus === "PAID" ? "pm-badge--ok" : "pm-badge--warn"
                        }`}
                      >
                        {p.paymentStatus === "PAID" ? "Pagada" : "Por Pagar"} ·{" "}
                        {p.paymentCondition === "CONTADO"
                          ? "Contado"
                          : p.paymentCondition === "CREDITO_15"
                            ? "Crédito 15d"
                            : "Crédito 30d"}
                      </span>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>
                      S/ {p.totalAmount.toFixed(2)}
                    </td>
                    <td>
                      {p.paymentStatus === "PENDING" ? (
                        <button
                          type="button"
                          className="pm-btn pm-btn--primary pm-btn--sm"
                          onClick={() => {
                            onMarkPurchasePaid(p.id);
                            setFeedback(`Factura ${p.invoiceNumber} marcada como pagada.`);
                          }}
                        >
                          Registrar Pago
                        </button>
                      ) : (
                        <span style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>Cancelada</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Proveedor / RUC</th>
                  <th>Contacto</th>
                  <th>Especialidad</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{s.name}</div>
                      <div style={{ fontSize: "0.74rem", color: "var(--pm-text-muted)" }}>RUC {s.ruc}</div>
                    </td>
                    <td>
                      <div>{s.contactName}</div>
                      <div style={{ fontSize: "0.74rem", color: "var(--pm-text-muted)" }}>
                        Tel: {s.phone}
                        {s.email ? ` · ${s.email}` : ""}
                      </div>
                    </td>
                    <td>{s.specialty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Registrar Compra */}
      {showPurchaseModal && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar Factura de Compra"
          onClick={() => setShowPurchaseModal(false)}
        >
          <div
            className="pm-modal"
            style={{ maxWidth: "760px", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-card__header">
              <div>
                <h3 className="pm-card__title">Registrar Factura de Compra (Ingreso a Almacén)</h3>
                <p className="pm-card__subtitle">
                  Al guardar, se incrementará el stock físico y se registrará cada ítem en el Kardex.
                </p>
              </div>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setShowPurchaseModal(false)}
              >
                Cerrar
              </button>
            </div>

            <div style={{ display: "grid", gap: "0.85rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 160px 150px", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Proveedor</label>
                  <select
                    className="pm-select"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (RUC {s.ruc})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="pm-label">N° Factura</label>
                  <input
                    className="pm-input"
                    placeholder="F001-004512"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Condición</label>
                  <select
                    className="pm-select"
                    value={paymentCondition}
                    onChange={(e) =>
                      setPaymentCondition(e.target.value as "CONTADO" | "CREDITO_15" | "CREDITO_30")
                    }
                  >
                    <option value="CONTADO">Contado</option>
                    <option value="CREDITO_15">Crédito 15 días</option>
                    <option value="CREDITO_30">Crédito 30 días</option>
                  </select>
                </div>
              </div>

              {/* Buscador de producto */}
              <div
                style={{
                  padding: "0.75rem",
                  borderRadius: "10px",
                  border: "1px solid var(--pm-border)",
                  background: "var(--pm-surface-alt)",
                  display: "grid",
                  gridTemplateColumns: "1fr 85px 115px auto",
                  gap: "0.5rem",
                  alignItems: "end",
                }}
              >
                <div style={{ position: "relative" }}>
                  <label className="pm-label">Buscar Producto (Nombre, SKU, OEM)</label>
                  <input
                    className="pm-input"
                    placeholder="Ej. Filtro Hilux, 15W40..."
                    value={
                      productDropdownOpen
                        ? productQuery
                        : selectedCatalogItem
                          ? `${selectedCatalogItem.sku} · ${selectedCatalogItem.name}`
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
                            setLineUnitCost((Number(c.sale_price) * 0.68).toFixed(2));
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
                          }}
                        >
                          <div style={{ fontWeight: 600, fontSize: "0.82rem" }}>{c.name}</div>
                          <div style={{ fontSize: "0.72rem", color: "var(--pm-text-muted)" }}>
                            {c.sku} · Stock actual: {Number(c.physical_qty)}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="pm-label">Cant.</label>
                  <input
                    type="number"
                    min="1"
                    className="pm-input tabular-nums"
                    value={lineQty}
                    onChange={(e) => setLineQty(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Costo Unit (S/)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="pm-input tabular-nums"
                    placeholder="Auto"
                    value={lineUnitCost}
                    onChange={(e) => setLineUnitCost(e.target.value)}
                  />
                </div>
                <button type="button" className="pm-btn pm-btn--primary" onClick={handleAddLine}>
                  <IconPlus size={14} /> Agregar
                </button>
              </div>

              {/* Líneas agregadas */}
              {lines.length > 0 && (
                <div className="pm-table-wrap">
                  <table className="pm-table">
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Cant.</th>
                        <th>Costo Unit.</th>
                        <th>Subtotal</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((l) => (
                        <tr key={l.catalogItemId}>
                          <td>
                            <strong>{l.name}</strong>
                            <div style={{ fontSize: "0.72rem", color: "var(--pm-text-muted)" }}>{l.sku}</div>
                          </td>
                          <td className="tabular-nums">{l.qty}</td>
                          <td className="tabular-nums">S/ {l.unitCost.toFixed(2)}</td>
                          <td className="tabular-nums" style={{ fontWeight: 700 }}>
                            S/ {(l.qty * l.unitCost).toFixed(2)}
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

              <div>
                <label className="pm-label">Observaciones (opcional)</label>
                <input
                  className="pm-input"
                  placeholder="Ej. Guía de remisión T001-00231, entrega en almacén central"
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong className="tabular-nums" style={{ fontSize: "1rem" }}>
                  Total Factura: S/ {draftTotal.toFixed(2)}
                </strong>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost"
                    onClick={() => setShowPurchaseModal(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="pm-btn pm-btn--primary"
                    disabled={!invoiceNumber.trim() || lines.length === 0}
                    onClick={handleSavePurchase}
                  >
                    Guardar e Ingresar Stock
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nuevo Proveedor */}
      {showSupplierModal && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar Nuevo Proveedor"
          onClick={() => setShowSupplierModal(false)}
        >
          <div className="pm-modal" style={{ maxWidth: "480px" }} onClick={(e) => e.stopPropagation()}>
            <div className="pm-card__header">
              <h3 className="pm-card__title">Nuevo Proveedor</h3>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setShowSupplierModal(false)}
              >
                Cerrar
              </button>
            </div>
            <div style={{ display: "grid", gap: "0.7rem" }}>
              <div>
                <label className="pm-label">RUC (11 dígitos)</label>
                <input className="pm-input" value={supRuc} onChange={(e) => setSupRuc(e.target.value)} placeholder="20XXXXXXXXX" />
              </div>
              <div>
                <label className="pm-label">Razón Social</label>
                <input className="pm-input" value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="DISTRIBUIDORA AUTOMOTRIZ S.A.C." />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                <div>
                  <label className="pm-label">Contacto</label>
                  <input className="pm-input" value={supContact} onChange={(e) => setSupContact(e.target.value)} placeholder="Nombre vendedor" />
                </div>
                <div>
                  <label className="pm-label">Teléfono</label>
                  <input className="pm-input" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="981 000 000" />
                </div>
              </div>
              <div>
                <label className="pm-label">Especialidad</label>
                <input className="pm-input" value={supSpecialty} onChange={(e) => setSupSpecialty(e.target.value)} placeholder="Filtros, lubricantes, suspensión..." />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.3rem" }}>
                <button type="button" className="pm-btn pm-btn--ghost" onClick={() => setShowSupplierModal(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pm-btn pm-btn--primary"
                  disabled={!supRuc.trim() || !supName.trim()}
                  onClick={handleSaveSupplier}
                >
                  Guardar Proveedor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
