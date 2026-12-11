import { FormEvent, useEffect, useState } from "react";
import { OmniboxItem } from "../api/client";
import {
  CUSTOMER_TIER_CONFIG,
  CustomerProfile,
  KanbanColumnId,
  SunatDocument,
  VEHICLE_HISTORY_BY_PLATE,
  WorkOrderCard,
  WorkOrderItem,
} from "../data/demoData";
import { IconPlus, IconPrinter } from "./Icons";
import { WorkOrderDetailModal } from "./WorkOrderDetailModal";
import { WorkOrderIntakeTicketModal } from "./WorkOrderIntakeTicketModal";

interface WorkshopKanbanProps {
  branchId: string;
  cashierUsername: string;
  cashIsOpen: boolean;
  catalog: OmniboxItem[];
  customers: CustomerProfile[];
  orders: WorkOrderCard[];
  onCreateOrder: (order: WorkOrderCard) => void;
  onMoveOrder: (orderId: string, nextStatus: KanbanColumnId) => void;
  onAddOrderItem: (orderId: string, item: WorkOrderItem) => void;
  onRemoveOrderItem: (orderId: string, itemId: string) => void;
  onIssueOrderVoucher: (orderId: string, itemId: string) => void;
  onSettleOrder: (orderId: string, doc: SunatDocument) => void;
  onGoToCash: () => void;
}

const COLUMNS: { id: KanbanColumnId; label: string }[] = [
  { id: "RECEPTION", label: "Recepción" },
  { id: "DIAGNOSIS", label: "Diagnóstico" },
  { id: "WAITING_PARTS", label: "Esperando Repuestos" },
  { id: "IN_REPAIR", label: "En Reparación" },
  { id: "READY_FOR_DELIVERY", label: "Listo para Entrega" },
];

export function WorkshopKanban({
  branchId,
  cashierUsername,
  cashIsOpen,
  catalog,
  customers,
  orders,
  onCreateOrder,
  onMoveOrder,
  onAddOrderItem,
  onRemoveOrderItem,
  onIssueOrderVoucher,
  onSettleOrder,
  onGoToCash,
}: WorkshopKanbanProps) {
  const [connected, setConnected] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [intakeOrderId, setIntakeOrderId] = useState<string | null>(null);
  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? null;
  const intakeOrder = orders.find((o) => o.id === intakeOrderId) ?? null;

  // Campos de ficha rápida por Placa / VIN
  const [plate, setPlate] = useState("");
  const [vin, setVin] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerDoc, setCustomerDoc] = useState("");
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [mileageKm, setMileageKm] = useState("");

  const filteredCustomers = customers.filter((c) => {
    const q = customerName.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.docNumber.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.vehicles.some((v) => v.plate.toLowerCase().includes(q))
    );
  });

  const handleSelectCustomer = (c: CustomerProfile) => {
    setCustomerName(c.name);
    setCustomerDoc(c.docNumber);
    setCustomerDropdownOpen(false);
    if (!plate.trim() && c.vehicles.length > 0) {
      const firstVeh = c.vehicles[0];
      setPlate(firstVeh.plate);
      setVehicle(`${firstVeh.brandModel} ${firstVeh.year}`);
      setMileageKm(String(firstVeh.mileageKm));
      setHistoryHint(
        `Cliente registrado (${CUSTOMER_TIER_CONFIG[c.tier].label}${c.discountPercent > 0 ? ` · ${c.discountPercent}% desc.` : ""}) — Vehículo ${firstVeh.plate} autocompletado.`
      );
    }
  };
  const [serviceSummary, setServiceSummary] = useState("");
  const [historyHint, setHistoryHint] = useState<string | null>(null);

  useEffect(() => {
    const wsBase = import.meta.env.VITE_WS_BASE_URL ?? "/ws";
    const source = new EventSource(`${wsBase}/events?branch_id=${encodeURIComponent(branchId)}`);
    source.addEventListener("connected", () => setConnected(true));
    source.onerror = () => setConnected(false);
    return () => source.close();
  }, [branchId]);

  const handlePlateChange = (raw: string) => {
    const formatted = raw.toUpperCase();
    setPlate(formatted);
    const match = VEHICLE_HISTORY_BY_PLATE[formatted.trim()];
    if (match) {
      setVin(match.vin);
      setVehicle(match.vehicle);
      setCustomerName(match.customerName);
      setMileageKm(String(match.lastMileageKm + 5000));
      setHistoryHint(
        `Historial encontrado: último servicio con ${match.lastMileageKm.toLocaleString()} km · Aceite previo: ${match.lastOil}`
      );
    } else {
      setHistoryHint(null);
    }
  };

  const handleSubmitOrder = (e: FormEvent) => {
    e.preventDefault();
    if (!plate.trim() || !vehicle.trim()) return;

    const nextNumber = `OT-2026-0${146 + orders.length}`;
    const newOrderId = `ot-${Date.now()}`;
    onCreateOrder({
      id: newOrderId,
      orderNumber: nextNumber,
      plate: plate.trim().toUpperCase(),
      vin: vin.trim() || "POR REGISTRAR",
      vehicle: vehicle.trim(),
      customerName: customerName.trim() || "Cliente Mostrador",
      customerDoc: customerDoc.trim() || undefined,
      mileageKm: Number(mileageKm) || 0,
      technician: "Asignación pendiente",
      status: "RECEPTION",
      serviceSummary: serviceSummary.trim() || "Inspección general en bahía",
      reservedPartsCount: 0,
      vouchersCount: 0,
      estimatedTotal: 180,
      createdAt: "Ahora",
    });

    setPlate("");
    setVin("");
    setVehicle("");
    setCustomerName("");
    setCustomerDoc("");
    setCustomerDropdownOpen(false);
    setMileageKm("");
    setServiceSummary("");
    setHistoryHint(null);
    setModalOpen(false);
    setIntakeOrderId(newOrderId);
  };

  return (
    <section aria-label="Tablero Kanban de Taller">
      <div className="pm-card" style={{ marginBottom: "1rem" }}>
        <div className="pm-card__header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="pm-card__title">Órdenes de Taller Automotriz (OT)</h2>
            <p className="pm-card__subtitle">
              Abre cualquier orden para agregar repuestos, emitir vales de consumo y facturar en un solo comprobante.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <span className={`pm-badge ${connected ? "pm-badge--ok" : "pm-badge--neutral"}`}>
              {connected ? "● SSE Tiempo Real Activo" : "○ SSE Local (Worker Go)"}
            </span>
            <button
              type="button"
              className="pm-btn pm-btn--primary"
              onClick={() => setModalOpen(true)}
            >
              <IconPlus size={16} /> Nueva OT (Ficha Placa/VIN)
            </button>
          </div>
        </div>
      </div>

      <div className="pm-kanban-grid">
        {COLUMNS.map((col, colIndex) => {
          const colCards = orders.filter((o) => o.status === col.id);
          return (
            <div key={col.id} className="pm-kanban-col">
              <div className="pm-kanban-col__head">
                <h3>{col.label}</h3>
                <span className="pm-badge pm-badge--brand tabular-nums">{colCards.length}</span>
              </div>

              {colCards.length === 0 ? (
                <div
                  style={{
                    fontSize: "0.8rem",
                    color: "var(--pm-text-muted)",
                    textAlign: "center",
                    padding: "1.5rem 0.5rem",
                  }}
                >
                  Sin vehículos en esta etapa
                </div>
              ) : (
                colCards.map((card) => (
                  <article key={card.id} className="pm-ot-card">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.4rem",
                      }}
                    >
                      <span className="pm-plate">{card.plate}</span>
                      <span style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                        {card.orderNumber}
                      </span>
                    </div>

                    <strong style={{ fontSize: "0.88rem" }}>{card.vehicle}</strong>
                    <div style={{ fontSize: "0.78rem", color: "var(--pm-text-muted)" }}>
                      {card.customerName} · {card.mileageKm.toLocaleString()} km
                    </div>

                    <p style={{ margin: "0.15rem 0", fontSize: "0.8rem" }}>
                      {card.serviceSummary}
                    </p>

                    <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                      <span className="pm-badge pm-badge--brand">
                        Reserva: {card.reservedPartsCount}
                      </span>
                      <span className="pm-badge pm-badge--neutral">
                        Vales: {card.vouchersCount}
                      </span>
                      {card.billedInvoiceNumber && (
                        <span className="pm-badge pm-badge--ok">
                          {card.billedInvoiceNumber}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingTop: "0.45rem",
                        marginTop: "0.2rem",
                        borderTop: "1px solid var(--pm-border-subtle)",
                        fontSize: "0.75rem",
                      }}
                    >
                      <span style={{ color: "var(--pm-text-muted)" }}>{card.technician}</span>
                      <strong className="tabular-nums">S/ {card.estimatedTotal.toFixed(2)}</strong>
                    </div>

                    <div style={{ display: "flex", gap: "0.35rem", marginTop: "0.25rem" }}>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        style={{ flex: 1 }}
                        onClick={() => setSelectedOrderId(card.id)}
                      >
                        {card.billedInvoiceNumber ? "Ver Detalle" : "Repuestos y Facturar"}
                      </button>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        title="Imprimir Ticket de Ingreso para el cliente"
                        onClick={() => setIntakeOrderId(card.id)}
                      >
                        <IconPrinter size={14} />
                      </button>
                    </div>

                    <div style={{ display: "flex", gap: "0.35rem", marginTop: "0.25rem" }}>
                      {colIndex > 0 && (
                        <button
                          type="button"
                          className="pm-btn pm-btn--ghost pm-btn--sm"
                          style={{ flex: 1 }}
                          onClick={() => onMoveOrder(card.id, COLUMNS[colIndex - 1].id)}
                        >
                          ← Atrás
                        </button>
                      )}
                      {colIndex < COLUMNS.length - 1 && (
                        <button
                          type="button"
                          className="pm-btn pm-btn--primary pm-btn--sm"
                          style={{ flex: 1 }}
                          onClick={() => onMoveOrder(card.id, COLUMNS[colIndex + 1].id)}
                        >
                          Avanzar →
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          );
        })}
      </div>

      {intakeOrder && (
        <WorkOrderIntakeTicketModal
          order={intakeOrder}
          onClose={() => setIntakeOrderId(null)}
        />
      )}

      {selectedOrder && (
        <WorkOrderDetailModal
          order={selectedOrder}
          catalog={catalog}
          cashIsOpen={cashIsOpen}
          cashierUsername={cashierUsername}
          onClose={() => setSelectedOrderId(null)}
          onAddItem={onAddOrderItem}
          onRemoveItem={onRemoveOrderItem}
          onIssueVoucher={onIssueOrderVoucher}
          onSettleOrder={onSettleOrder}
          onGoToCash={onGoToCash}
        />
      )}

      {modalOpen && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Nueva Orden de Trabajo"
          onClick={() => setModalOpen(false)}
        >
          <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">Recepción de Taller — Ficha Rápida por Placa / VIN</h2>
                <p className="pm-card__subtitle">
                  Prueba digitando una placa conocida como <strong>B8K-741</strong> o{" "}
                  <strong>M4P-912</strong> para autocompletar historial.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitOrder}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Placa del Vehículo *</label>
                  <input
                    className="pm-input"
                    required
                    value={plate}
                    onChange={(e) => handlePlateChange(e.target.value)}
                    placeholder="ej. B8K-741"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">Kilometraje Actual</label>
                  <input
                    className="pm-input tabular-nums"
                    type="number"
                    min={0}
                    value={mileageKm}
                    onChange={(e) => setMileageKm(e.target.value)}
                    placeholder="ej. 150000"
                  />
                </div>
              </div>

              {historyHint && (
                <div
                  className="pm-badge pm-badge--ok"
                  style={{
                    display: "flex",
                    width: "100%",
                    borderRadius: "8px",
                    padding: "0.55rem 0.75rem",
                    marginBottom: "0.85rem",
                    whiteSpace: "normal",
                  }}
                >
                  {historyHint}
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Marca / Modelo / Motor *</label>
                  <input
                    className="pm-input"
                    required
                    value={vehicle}
                    onChange={(e) => setVehicle(e.target.value)}
                    placeholder="ej. Toyota Hilux 4x4 2KD"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">VIN / Chasis</label>
                  <input
                    className="pm-input"
                    value={vin}
                    onChange={(e) => setVin(e.target.value)}
                    placeholder="17 caracteres"
                  />
                </div>
              </div>

              <div className="pm-field" style={{ position: "relative" }}>
                <label className="pm-label">
                  Cliente / Propietario (buscar por nombre, DNI, RUC o placa)
                </label>
                <input
                  className="pm-input"
                  value={customerName}
                  onFocus={() => setCustomerDropdownOpen(true)}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setCustomerDoc("");
                    setCustomerDropdownOpen(true);
                  }}
                  onBlur={() => setTimeout(() => setCustomerDropdownOpen(false), 160)}
                  placeholder="Escribe para buscar cliente registrado o ingresa uno nuevo..."
                />
                {customerDropdownOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      zIndex: 30,
                      marginTop: "0.25rem",
                      maxHeight: "200px",
                      overflowY: "auto",
                      background: "var(--pm-surface)",
                      border: "1px solid var(--pm-border)",
                      borderRadius: "9px",
                      boxShadow: "0 12px 28px rgba(0, 0, 0, 0.22)",
                    }}
                  >
                    {filteredCustomers.length === 0 ? (
                      <div
                        style={{
                          padding: "0.65rem 0.75rem",
                          fontSize: "0.8rem",
                          color: "var(--pm-text-muted)",
                        }}
                      >
                        Sin coincidencias en BD — se registrará como cliente nuevo en esta OT.
                      </div>
                    ) : (
                      filteredCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCustomer(c);
                          }}
                          style={{
                            width: "100%",
                            textAlign: "left",
                            padding: "0.55rem 0.75rem",
                            border: "none",
                            borderBottom: "1px solid var(--pm-border-subtle)",
                            background: "transparent",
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
                              {c.docType} {c.docNumber} · Tel: {c.phone}
                              {c.vehicles.length > 0
                                ? ` · Placas: ${c.vehicles.map((v) => v.plate).join(", ")}`
                                : ""}
                            </div>
                          </div>
                          {c.discountPercent > 0 && (
                            <span className={`pm-badge ${CUSTOMER_TIER_CONFIG[c.tier].badgeClass}`}>
                              {c.discountPercent}% desc.
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="pm-field">
                <label className="pm-label">Motivo de Ingreso / Falla Reportada</label>
                <input
                  className="pm-input"
                  value={serviceSummary}
                  onChange={(e) => setServiceSummary(e.target.value)}
                  placeholder="ej. Mantenimiento 10k km, cambio de filtro y aceite 15W40"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="pm-btn pm-btn--primary">
                  Registrar OT en Recepción
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
