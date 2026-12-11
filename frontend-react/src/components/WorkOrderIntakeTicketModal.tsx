import { useState } from "react";
import { WorkOrderCard } from "../data/demoData";
import { IconPrinter } from "./Icons";

export type IntakeFormat = "80MM" | "A4";

interface WorkOrderIntakeTicketModalProps {
  order: WorkOrderCard | null;
  onClose: () => void;
}

const DEFAULT_CHECKLIST = [
  { id: "spare", label: "Llanta de repuesto", checked: true },
  { id: "jack", label: "Gata y llave de ruedas", checked: true },
  { id: "docs", label: "Tarjeta de propiedad / SOAT", checked: true },
  { id: "radio", label: "Radio / Pantalla operativa", checked: true },
  { id: "valuables", label: "Sin objetos de valor en cabina", checked: true },
];

export function WorkOrderIntakeTicketModal({
  order,
  onClose,
}: WorkOrderIntakeTicketModalProps) {
  const [format, setFormat] = useState<IntakeFormat>("80MM");
  const [fuelLevel, setFuelLevel] = useState<"Reserva" | "1/4" | "1/2" | "3/4" | "Lleno">("1/2");
  const [bodyNotes, setBodyNotes] = useState("Sin abolladuras graves visibles al ingreso.");
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);

  if (!order) return null;

  const isThermal = format === "80MM";

  const toggleCheck = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  return (
    <div
      className="pm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Ticket de ingreso ${order.orderNumber}`}
      onClick={onClose}
    >
      <div
        className="pm-modal"
        style={{ maxWidth: isThermal ? "540px" : "820px", maxHeight: "92vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pm-card__header pm-no-print">
          <div>
            <h2 className="pm-card__title">Ticket / Constancia de Ingreso de Vehículo</h2>
            <p className="pm-card__subtitle">
              Documento de recepción para entregar al cliente antes de iniciar el servicio.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${format === "80MM" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setFormat("80MM")}
            >
              Ticket 80mm
            </button>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${format === "A4" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setFormat("A4")}
            >
              Constancia A4
            </button>
            <button
              type="button"
              className="pm-btn pm-btn--primary pm-btn--sm"
              onClick={() => window.print()}
            >
              <IconPrinter size={14} /> Imprimir
            </button>
            <button type="button" className="pm-btn pm-btn--ghost pm-btn--sm" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </div>

        {/* Controles rápidos antes de imprimir (no salen en impresión) */}
        <div
          className="pm-no-print"
          style={{
            padding: "0.75rem",
            borderRadius: "10px",
            background: "var(--pm-surface-alt)",
            border: "1px solid var(--pm-border)",
            marginBottom: "1rem",
            display: "grid",
            gap: "0.6rem",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.8rem", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <label className="pm-label" style={{ margin: 0 }}>
                Combustible:
              </label>
              <select
                className="pm-select"
                style={{ width: "120px", padding: "0.28rem 0.5rem" }}
                value={fuelLevel}
                onChange={(e) =>
                  setFuelLevel(e.target.value as "Reserva" | "1/4" | "1/2" | "3/4" | "Lleno")
                }
              >
                <option value="Reserva">Reserva</option>
                <option value="1/4">1/4</option>
                <option value="1/2">1/2</option>
                <option value="3/4">3/4</option>
                <option value="Lleno">Lleno</option>
              </select>
            </div>
            <div style={{ flex: "1 1 240px" }}>
              <input
                type="text"
                className="pm-input"
                style={{ padding: "0.3rem 0.55rem", fontSize: "0.8rem" }}
                placeholder="Observaciones de carrocería / rayones..."
                value={bodyNotes}
                onChange={(e) => setBodyNotes(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", fontSize: "0.78rem" }}>
            {checklist.map((item) => (
              <label
                key={item.id}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", cursor: "pointer" }}
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => toggleCheck(item.id)}
                />
                {item.label}
              </label>
            ))}
          </div>
        </div>

        {/* Vista imprimible */}
        <div
          style={{
            margin: "0 auto",
            width: isThermal ? "320px" : "100%",
            background: "#ffffff",
            color: "#0f172a",
            border: "1px solid #cbd5e1",
            borderRadius: isThermal ? "6px" : "10px",
            padding: isThermal ? "1rem 0.85rem" : "1.6rem 1.8rem",
            fontFamily: isThermal ? "'Courier New', monospace" : "inherit",
            fontSize: isThermal ? "0.78rem" : "0.86rem",
            lineHeight: 1.45,
          }}
        >
          {/* Encabezado */}
          <div
            style={{
              textAlign: "center",
              borderBottom: "1px dashed #94a3b8",
              paddingBottom: "0.65rem",
              marginBottom: "0.75rem",
            }}
          >
            <div style={{ fontWeight: 800, fontSize: isThermal ? "0.95rem" : "1.15rem" }}>
              PAOMAR MOTOR&apos;S E.I.R.L.
            </div>
            <div style={{ fontSize: "0.75rem", color: "#475569" }}>
              Taller Automotriz · Repuestos y Lubricantes
            </div>
            <div
              style={{
                marginTop: "0.45rem",
                fontWeight: 800,
                fontSize: isThermal ? "0.86rem" : "1rem",
                letterSpacing: "0.03em",
              }}
            >
              CONSTANCIA DE INGRESO DE VEHÍCULO
            </div>
            <div style={{ fontWeight: 700, marginTop: "0.15rem" }}>
              {order.orderNumber} · {order.createdAt}
            </div>
          </div>

          {/* Datos Cliente y Vehículo */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: isThermal ? "1fr" : "1fr 1fr",
              gap: "0.35rem 1.2rem",
              borderBottom: "1px dashed #94a3b8",
              paddingBottom: "0.65rem",
              marginBottom: "0.75rem",
            }}
          >
            <div>
              <strong>Cliente:</strong> {order.customerName}
            </div>
            <div>
              <strong>Placa:</strong> {order.plate}
            </div>
            <div>
              <strong>Vehículo:</strong> {order.vehicle}
            </div>
            <div>
              <strong>Kilometraje:</strong> {order.mileageKm.toLocaleString()} km
            </div>
            <div>
              <strong>VIN / Chasis:</strong> {order.vin}
            </div>
            <div>
              <strong>Combustible:</strong> {fuelLevel} · <strong>Técnico:</strong> {order.technician}
            </div>
          </div>

          {/* Trabajo solicitado */}
          <div
            style={{
              borderBottom: "1px dashed #94a3b8",
              paddingBottom: "0.65rem",
              marginBottom: "0.75rem",
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: "0.25rem" }}>
              TRABAJO SOLICITADO / DIAGNÓSTICO INICIAL:
            </div>
            <div>{order.serviceSummary}</div>
            <div style={{ marginTop: "0.4rem" }}>
              <strong>Presupuesto referencial:</strong> S/ {order.estimatedTotal.toFixed(2)}{" "}
              <span style={{ fontSize: "0.72rem", color: "#475569" }}>
                (sujeto a diagnóstico final; no es comprobante de pago)
              </span>
            </div>
          </div>

          {/* Checklist de recepción */}
          <div
            style={{
              borderBottom: "1px dashed #94a3b8",
              paddingBottom: "0.65rem",
              marginBottom: "0.75rem",
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: "0.25rem" }}>
              INVENTARIO DE RECEPCIÓN:
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: isThermal ? "1fr" : "1fr 1fr",
                gap: "0.2rem 1rem",
              }}
            >
              {checklist.map((item) => (
                <div key={item.id}>
                  [{item.checked ? "X" : " "}] {item.label}
                </div>
              ))}
            </div>
            {bodyNotes.trim() && (
              <div style={{ marginTop: "0.35rem" }}>
                <strong>Observaciones:</strong> {bodyNotes}
              </div>
            )}
          </div>

          {/* Condiciones y Firmas */}
          <div style={{ fontSize: "0.72rem", color: "#475569", marginBottom: "1.4rem" }}>
            * Presente este ticket para retirar su vehículo. Paomar Motor&apos;s E.I.R.L. no se
            responsabiliza por objetos de valor no declarados al momento del ingreso.
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "1.2rem",
              marginTop: "1.8rem",
              textAlign: "center",
              fontSize: "0.75rem",
            }}
          >
            <div>
              <div style={{ borderTop: "1px solid #334155", paddingTop: "0.3rem" }}>
                Firma del Cliente
              </div>
            </div>
            <div>
              <div style={{ borderTop: "1px solid #334155", paddingTop: "0.3rem" }}>
                Recepción / Asesor Taller
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
