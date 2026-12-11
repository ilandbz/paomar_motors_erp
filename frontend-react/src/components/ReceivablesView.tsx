import { useState } from "react";
import {
  CustomerProfile,
  PaymentMethod,
  ReceivableAccount,
} from "../data/demoData";
import { CustomerSearchSelect } from "./CustomerSearchSelect";
import { IconPlus, IconWallet } from "./Icons";

interface ReceivablesViewProps {
  receivables: ReceivableAccount[];
  customers: CustomerProfile[];
  cashIsOpen: boolean;
  onAddReceivable: (account: ReceivableAccount) => void;
  onRecordPayment: (
    receivableId: string,
    amount: number,
    paymentMethod: PaymentMethod,
    reference: string
  ) => void;
  onGoToCash: () => void;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  YAPE_PLIN: "Yape / Plin",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
};

export function ReceivablesView({
  receivables,
  customers,
  cashIsOpen,
  onAddReceivable,
  onRecordPayment,
  onGoToCash,
}: ReceivablesViewProps) {
  const [filterStatus, setFilterStatus] = useState<"ALL" | "OPEN" | "OVERDUE" | "PAID">("ALL");
  const [payModalId, setPayModalId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("YAPE_PLIN");
  const [payRef, setPayRef] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Nueva cuenta por cobrar
  const [newCustomerId, setNewCustomerId] = useState(customers[0]?.id ?? "");
  const [newInvoiceNumber, setNewInvoiceNumber] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newDueDays, setNewDueDays] = useState("15");
  const [newNotes, setNewNotes] = useState("");

  const payTarget = receivables.find((r) => r.id === payModalId) ?? null;

  const totalPending = receivables.reduce(
    (s, r) => s + Math.max(0, r.totalAmount - r.paidAmount),
    0
  );
  const totalOverdue = receivables
    .filter((r) => r.status === "OVERDUE")
    .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);
  const totalCollected = receivables.reduce((s, r) => s + r.paidAmount, 0);

  const filtered = receivables.filter((r) => {
    if (filterStatus === "OPEN") return r.status !== "PAID";
    if (filterStatus === "OVERDUE") return r.status === "OVERDUE";
    if (filterStatus === "PAID") return r.status === "PAID";
    return true;
  });

  const openPayModal = (r: ReceivableAccount) => {
    const remaining = Math.max(0, r.totalAmount - r.paidAmount);
    setPayModalId(r.id);
    setPayAmount(remaining.toFixed(2));
    setPayMethod("YAPE_PLIN");
    setPayRef("");
  };

  const handleConfirmPayment = () => {
    if (!payTarget) return;
    if (!cashIsOpen) return;
    const remaining = Math.max(0, payTarget.totalAmount - payTarget.paidAmount);
    const amount = Math.min(remaining, Math.max(0.01, Number(payAmount) || 0));
    if (amount <= 0) return;

    onRecordPayment(
      payTarget.id,
      Number(amount.toFixed(2)),
      payMethod,
      payRef.trim() || `ABONO-${payTarget.invoiceNumber}`
    );
    setPayModalId(null);
    setFeedback(
      `Abono de S/ ${amount.toFixed(2)} registrado para ${payTarget.invoiceNumber} e ingresado al Arqueo de Caja.`
    );
  };

  const handleCreateReceivable = () => {
    const cust = customers.find((c) => c.id === newCustomerId);
    const amount = Number(newAmount);
    if (!cust || !newInvoiceNumber.trim() || !(amount > 0)) return;

    const account: ReceivableAccount = {
      id: `rec-${Date.now()}`,
      invoiceNumber: newInvoiceNumber.trim().toUpperCase(),
      customerDoc: cust.docNumber,
      customerName: cust.name,
      issuedAt: "Ahora",
      dueDate: `Vence en ${newDueDays} días`,
      totalAmount: Number(amount.toFixed(2)),
      paidAmount: 0,
      status: "PENDING",
      notes: newNotes.trim() || undefined,
      payments: [],
    };
    onAddReceivable(account);
    setShowNewModal(false);
    setNewInvoiceNumber("");
    setNewAmount("");
    setNewNotes("");
    setFeedback(`Cuenta a crédito ${account.invoiceNumber} registrada por S/ ${account.totalAmount.toFixed(2)}.`);
  };

  return (
    <section aria-label="Cuentas por Cobrar y Créditos" style={{ display: "grid", gap: "1rem" }}>
      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Saldo Total por Cobrar</span>
            <IconWallet size={16} />
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalPending.toFixed(2)}</div>
          <span className="pm-badge pm-badge--info">Créditos a empresas y flotas</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Cartera Vencida</span>
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalOverdue.toFixed(2)}</div>
          <span className={`pm-badge ${totalOverdue > 0 ? "pm-badge--error" : "pm-badge--ok"}`}>
            {totalOverdue > 0 ? "Requiere cobranza" : "Sin facturas vencidas"}
          </span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Total Cobrado (Abonos)</span>
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalCollected.toFixed(2)}</div>
          <span className="pm-badge pm-badge--ok">Sincronizado con Caja</span>
        </div>
      </div>

      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Cuentas por Cobrar — Créditos a Flotas y Empresas</h2>
            <p className="pm-card__subtitle">
              Controla facturas al crédito, registra abonos parciales o totales e ingresa los cobros directo al arqueo de caja.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <select
              className="pm-select"
              style={{ width: "170px" }}
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as "ALL" | "OPEN" | "OVERDUE" | "PAID")}
            >
              <option value="ALL">Todas las cuentas</option>
              <option value="OPEN">Con saldo pendiente</option>
              <option value="OVERDUE">Solo vencidas</option>
              <option value="PAID">Canceladas</option>
            </select>
            <button
              type="button"
              className="pm-btn pm-btn--primary pm-btn--sm"
              onClick={() => setShowNewModal(true)}
            >
              <IconPlus size={14} /> Nueva Cuenta a Crédito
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

        <div className="pm-table-wrap">
          <table className="pm-table">
            <thead>
              <tr>
                <th>Comprobante / Emisión</th>
                <th>Cliente / RUC</th>
                <th>Vencimiento</th>
                <th>Total / Abonado</th>
                <th>Saldo</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const balance = Math.max(0, r.totalAmount - r.paidAmount);
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.invoiceNumber}</strong>
                      <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>{r.issuedAt}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.customerName}</div>
                      <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                        Doc: {r.customerDoc}
                      </div>
                      {r.notes && (
                        <div style={{ fontSize: "0.72rem", color: "var(--pm-text-muted)" }}>{r.notes}</div>
                      )}
                    </td>
                    <td style={{ fontSize: "0.8rem" }}>{r.dueDate}</td>
                    <td className="tabular-nums">
                      <div>S/ {r.totalAmount.toFixed(2)}</div>
                      <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                        Abonado: S/ {r.paidAmount.toFixed(2)} ({r.payments.length})
                      </div>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 800 }}>
                      S/ {balance.toFixed(2)}
                    </td>
                    <td>
                      {r.status === "PAID" ? (
                        <span className="pm-badge pm-badge--ok">Pagada</span>
                      ) : r.status === "OVERDUE" ? (
                        <span className="pm-badge pm-badge--error">Vencida</span>
                      ) : r.status === "PARTIAL" ? (
                        <span className="pm-badge pm-badge--info">Abono Parcial</span>
                      ) : (
                        <span className="pm-badge pm-badge--warn">Pendiente</span>
                      )}
                    </td>
                    <td>
                      {r.status !== "PAID" ? (
                        <button
                          type="button"
                          className="pm-btn pm-btn--primary pm-btn--sm"
                          onClick={() => openPayModal(r)}
                        >
                          Registrar Abono
                        </button>
                      ) : (
                        <span style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>Cancelada</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Registrar Abono */}
      {payTarget && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar Abono"
          onClick={() => setPayModalId(null)}
        >
          <div className="pm-modal" style={{ maxWidth: "460px" }} onClick={(e) => e.stopPropagation()}>
            <div className="pm-card__header">
              <div>
                <h3 className="pm-card__title">Registrar Abono — {payTarget.invoiceNumber}</h3>
                <p className="pm-card__subtitle">
                  {payTarget.customerName} · Saldo actual:{" "}
                  <strong>S/ {Math.max(0, payTarget.totalAmount - payTarget.paidAmount).toFixed(2)}</strong>
                </p>
              </div>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setPayModalId(null)}
              >
                Cerrar
              </button>
            </div>

            <div style={{ display: "grid", gap: "0.75rem" }}>
              {!cashIsOpen && (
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
                  <span>Abre tu turno de caja para registrar este cobro.</span>
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost pm-btn--sm"
                    onClick={() => {
                      setPayModalId(null);
                      onGoToCash();
                    }}
                  >
                    Ir a Caja
                  </button>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Monto del Abono (S/)</label>
                  <input
                    type="number"
                    step="0.10"
                    className="pm-input tabular-nums"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Medio de Pago</label>
                  <select
                    className="pm-select"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  >
                    {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((pm) => (
                      <option key={pm} value={pm}>
                        {PAYMENT_LABELS[pm]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="pm-label">N° Operación / Referencia</label>
                <input
                  className="pm-input"
                  placeholder="Ej. YAPE-991023 o OP-BCP-4410"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setPayModalId(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pm-btn pm-btn--primary"
                  disabled={!cashIsOpen || !(Number(payAmount) > 0)}
                  onClick={handleConfirmPayment}
                >
                  Confirmar Abono
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nueva Cuenta a Crédito */}
      {showNewModal && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Nueva Cuenta a Crédito"
          onClick={() => setShowNewModal(false)}
        >
          <div className="pm-modal" style={{ maxWidth: "480px" }} onClick={(e) => e.stopPropagation()}>
            <div className="pm-card__header">
              <h3 className="pm-card__title">Nueva Cuenta por Cobrar (Crédito)</h3>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setShowNewModal(false)}
              >
                Cerrar
              </button>
            </div>
            <div style={{ display: "grid", gap: "0.7rem" }}>
              <CustomerSearchSelect
                customers={customers}
                selectedCustomerId={newCustomerId || null}
                onSelect={(c) => setNewCustomerId(c?.id ?? "")}
                label="Buscar Cliente (Nombre, DNI, RUC o Placa)"
                emptyOptionLabel="Seleccionar cliente..."
              />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 120px 110px", gap: "0.5rem" }}>
                <div>
                  <label className="pm-label">N° Comprobante</label>
                  <input
                    className="pm-input"
                    placeholder="F001-004910"
                    value={newInvoiceNumber}
                    onChange={(e) => setNewInvoiceNumber(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Monto (S/)</label>
                  <input
                    type="number"
                    step="0.10"
                    className="pm-input tabular-nums"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Plazo (días)</label>
                  <select
                    className="pm-select"
                    value={newDueDays}
                    onChange={(e) => setNewDueDays(e.target.value)}
                  >
                    <option value="7">7 días</option>
                    <option value="15">15 días</option>
                    <option value="30">30 días</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="pm-label">Concepto / Observaciones</label>
                <input
                  className="pm-input"
                  placeholder="Ej. Mantenimiento de flota mensual"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setShowNewModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pm-btn pm-btn--primary"
                  disabled={!newInvoiceNumber.trim() || !(Number(newAmount) > 0)}
                  onClick={handleCreateReceivable}
                >
                  Guardar Cuenta
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
