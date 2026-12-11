import { FormEvent, useState } from "react";
import { CashMovement, CashSession, PaymentMethod } from "../data/demoData";
import { IconPlus, IconReceipt, IconWallet } from "./Icons";

interface CashRegisterViewProps {
  currentUsername: string;
  sessions: CashSession[];
  onOpenSession: (openingBalance: number, registerName: string) => void;
  onAddMovement: (movement: Omit<CashMovement, "id" | "createdAt" | "actor">) => void;
  onCloseSession: (countedCash: number, notes: string) => void;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  YAPE_PLIN: "Yape / Plin",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
};

const MOVEMENT_TYPE_LABELS: Record<CashMovement["movementType"], string> = {
  OPENING: "Apertura de Caja",
  SALE_IN: "Venta Mostrador POS",
  WORKSHOP_IN: "Liquidación OT Taller",
  MANUAL_IN: "Ingreso Manual",
  EXPENSE_OUT: "Egreso / Gasto Caja Chica",
  BANK_DEPOSIT_OUT: "Depósito / Remesa Banco",
};

export function CashRegisterView({
  currentUsername,
  sessions,
  onOpenSession,
  onAddMovement,
  onCloseSession,
}: CashRegisterViewProps) {
  const activeSession = sessions.find((s) => s.status === "OPEN") ?? null;
  const closedSessions = sessions.filter((s) => s.status === "CLOSED");

  const [subTab, setSubTab] = useState<"current" | "history">("current");
  const [toast, setToast] = useState<{ type: "ok" | "warn" | "error"; text: string } | null>(null);

  // Modal Abrir Caja
  const [openModal, setOpenModal] = useState(false);
  const [openingAmount, setOpeningAmount] = useState("350.00");
  const [registerName, setRegisterName] = useState("Caja Principal Mostrador");

  // Modal Ingreso / Egreso
  const [movModal, setMovModal] = useState(false);
  const [movDirection, setMovDirection] = useState<"IN" | "OUT">("OUT");
  const [movType, setMovType] = useState<CashMovement["movementType"]>("EXPENSE_OUT");
  const [movMethod, setMovMethod] = useState<PaymentMethod>("CASH");
  const [movAmount, setMovAmount] = useState("");
  const [movRef, setMovRef] = useState("");
  const [movNotes, setMovNotes] = useState("");
  const [movError, setMovError] = useState<string | null>(null);

  // Modal Arqueo y Cierre
  const [closeModal, setCloseModal] = useState(false);
  const [countedCash, setCountedCash] = useState("");
  const [closingNotes, setClosingNotes] = useState("");

  const stats = (() => {
    if (!activeSession) {
      return {
        cashIn: 0,
        cashOut: 0,
        expectedCash: 0,
        yapePlin: 0,
        cardTransfer: 0,
        totalOut: 0,
        totalNetSales: 0,
      };
    }

    let cashIn = 0;
    let cashOut = 0;
    let yapePlin = 0;
    let cardTransfer = 0;
    let totalOut = 0;
    let totalNetSales = 0;

    for (const m of activeSession.movements) {
      if (m.direction === "IN") {
        if (m.paymentMethod === "CASH") cashIn += m.amount;
        if (m.paymentMethod === "YAPE_PLIN") yapePlin += m.amount;
        if (m.paymentMethod === "CARD" || m.paymentMethod === "TRANSFER") {
          cardTransfer += m.amount;
        }
        if (m.movementType === "SALE_IN" || m.movementType === "WORKSHOP_IN") {
          totalNetSales += m.amount;
        }
      } else {
        totalOut += m.amount;
        if (m.paymentMethod === "CASH") cashOut += m.amount;
      }
    }

    return {
      cashIn,
      cashOut,
      expectedCash: activeSession.openingBalance + cashIn - cashOut,
      yapePlin,
      cardTransfer,
      totalOut,
      totalNetSales,
    };
  })();

  const handleOpenSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(openingAmount);
    if (Number.isNaN(amount) || amount < 0) return;
    onOpenSession(amount, registerName);
    setOpenModal(false);
    setToast({
      type: "ok",
      text: `Turno abierto en ${registerName} con fondo inicial de S/ ${amount.toFixed(2)}.`,
    });
  };

  const handleMovementSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMovError(null);
    const amount = Number(movAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      setMovError("Ingresa un monto mayor a 0.");
      return;
    }
    if (movRef.trim().length < 3) {
      setMovError("Ingresa un comprobante o referencia (ej. Vale caja, recibo o voucher).");
      return;
    }
    if (movDirection === "OUT" && movMethod === "CASH" && amount > stats.expectedCash) {
      setMovError(
        `El egreso en efectivo (S/ ${amount.toFixed(2)}) supera el saldo actual en gaveta (S/ ${stats.expectedCash.toFixed(2)}).`
      );
      return;
    }

    onAddMovement({
      movementType: movType,
      paymentMethod: movMethod,
      direction: movDirection,
      amount,
      reference: movRef.trim(),
      notes: movNotes.trim() || MOVEMENT_TYPE_LABELS[movType],
    });
    setMovModal(false);
    setMovAmount("");
    setMovRef("");
    setMovNotes("");
    setToast({
      type: "ok",
      text: `${movDirection === "IN" ? "Ingreso" : "Egreso"} de S/ ${amount.toFixed(2)} registrado en caja.`,
    });
  };

  const handleCloseSubmit = (e: FormEvent) => {
    e.preventDefault();
    const counted = Number(countedCash);
    if (Number.isNaN(counted) || counted < 0) return;
    onCloseSession(counted, closingNotes.trim() || "Cierre de turno regular");
    setCloseModal(false);
    setCountedCash("");
    setClosingNotes("");
    setToast({
      type: "warn",
      text: `Turno de caja cerrado y archivado en el historial de arqueos.`,
    });
  };

  const parsedCounted = countedCash === "" ? null : Number(countedCash);
  const closingDiff =
    parsedCounted !== null && !Number.isNaN(parsedCounted)
      ? parsedCounted - stats.expectedCash
      : null;

  return (
    <section aria-label="Módulo de Caja y Arqueo">
      <div className="pm-kpi-grid">
        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Efectivo en Gaveta (Esperado)</span>
            <IconWallet size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">
            S/ {stats.expectedCash.toFixed(2)}
          </div>
          <span
            className={`pm-badge ${activeSession ? "pm-badge--ok" : "pm-badge--error"}`}
            style={{ width: "fit-content" }}
          >
            {activeSession
              ? `Fondo inicial S/ ${activeSession.openingBalance.toFixed(2)}`
              : "Caja cerrada"}
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Recaudado Yape / Plin</span>
            <IconReceipt size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">
            S/ {stats.yapePlin.toFixed(2)}
          </div>
          <span className="pm-badge pm-badge--brand" style={{ width: "fit-content" }}>
            Billeteras digitales del turno
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Tarjeta &amp; Transferencias</span>
            <IconReceipt size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">
            S/ {stats.cardTransfer.toFixed(2)}
          </div>
          <span className="pm-badge pm-badge--neutral" style={{ width: "fit-content" }}>
            Abonos bancarios directos
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Egresos / Caja Chica</span>
            <IconWallet size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">
            S/ {stats.totalOut.toFixed(2)}
          </div>
          <span className="pm-badge pm-badge--warn" style={{ width: "fit-content" }}>
            Ventas del turno: S/ {stats.totalNetSales.toFixed(2)}
          </span>
        </article>
      </div>

      {toast && (
        <div
          className={`pm-badge ${
            toast.type === "ok"
              ? "pm-badge--ok"
              : toast.type === "warn"
                ? "pm-badge--warn"
                : "pm-badge--error"
          }`}
          style={{
            display: "flex",
            justifyContent: "space-between",
            width: "100%",
            borderRadius: "9px",
            padding: "0.6rem 0.85rem",
            marginBottom: "1rem",
            whiteSpace: "normal",
          }}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            className="pm-btn pm-btn--ghost pm-btn--sm"
            onClick={() => setToast(null)}
          >
            Cerrar
          </button>
        </div>
      )}

      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">
              Control de Caja — {activeSession ? activeSession.registerName : "Sin turno abierto"}
            </h2>
            <p className="pm-card__subtitle">
              {activeSession
                ? `Turno abierto ${activeSession.openedAt} por @${activeSession.openedBy} · Integrado automáticamente con Mostrador POS`
                : "Abre un turno de caja con tu fondo inicial de efectivo para registrar ventas y egresos."}
            </p>
          </div>

          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            {activeSession ? (
              <>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost pm-btn--sm"
                  onClick={() => {
                    setMovDirection("OUT");
                    setMovType("EXPENSE_OUT");
                    setMovMethod("CASH");
                    setMovError(null);
                    setMovModal(true);
                  }}
                >
                  <IconPlus size={14} /> Ingreso / Egreso
                </button>
                <button
                  type="button"
                  className="pm-btn pm-btn--dark pm-btn--sm"
                  onClick={() => {
                    setCountedCash(stats.expectedCash.toFixed(2));
                    setClosingNotes("");
                    setCloseModal(true);
                  }}
                >
                  Arqueo y Cerrar Caja
                </button>
              </>
            ) : (
              <button
                type="button"
                className="pm-btn pm-btn--primary"
                onClick={() => setOpenModal(true)}
              >
                <IconWallet size={16} /> Abrir Turno de Caja
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.45rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className={`pm-btn pm-btn--sm ${subTab === "current" ? "pm-btn--primary" : "pm-btn--ghost"}`}
            onClick={() => setSubTab("current")}
          >
            Movimientos del Turno ({activeSession?.movements.length ?? 0})
          </button>
          <button
            type="button"
            className={`pm-btn pm-btn--sm ${subTab === "history" ? "pm-btn--primary" : "pm-btn--ghost"}`}
            onClick={() => setSubTab("history")}
          >
            Historial de Cierres ({closedSessions.length})
          </button>
        </div>

        {subTab === "current" ? (
          !activeSession ? (
            <div
              style={{
                textAlign: "center",
                padding: "2.2rem 1rem",
                color: "var(--pm-text-muted)",
              }}
            >
              No hay una caja abierta en este momento. Haz clic en{" "}
              <strong>Abrir Turno de Caja</strong> para iniciar operaciones.
            </div>
          ) : (
            <div className="pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Hora</th>
                    <th>Concepto</th>
                    <th>Medio de Pago</th>
                    <th>Referencia / Detalle</th>
                    <th>Usuario</th>
                    <th style={{ textAlign: "right" }}>Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSession.movements.map((mov) => (
                    <tr key={mov.id}>
                      <td className="tabular-nums">{mov.createdAt}</td>
                      <td>
                        <span
                          className={`pm-badge ${
                            mov.direction === "IN" ? "pm-badge--ok" : "pm-badge--error"
                          }`}
                        >
                          {MOVEMENT_TYPE_LABELS[mov.movementType]}
                        </span>
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--neutral">
                          {PAYMENT_LABELS[mov.paymentMethod]}
                        </span>
                      </td>
                      <td>
                        <strong>{mov.reference}</strong>
                        <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                          {mov.notes}
                        </div>
                      </td>
                      <td>@{mov.actor}</td>
                      <td
                        className="tabular-nums"
                        style={{
                          textAlign: "right",
                          fontWeight: 700,
                          color:
                            mov.direction === "IN"
                              ? "var(--pm-status-ok)"
                              : "var(--pm-status-error)",
                        }}
                      >
                        {mov.direction === "IN" ? "+" : "−"} S/ {mov.amount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Caja</th>
                  <th>Apertura → Cierre</th>
                  <th>Responsables</th>
                  <th>Fondo Inicial</th>
                  <th>Esperado</th>
                  <th>Contado Real</th>
                  <th>Diferencia</th>
                  <th>Observaciones</th>
                </tr>
              </thead>
              <tbody>
                {closedSessions.map((sess) => {
                  const diff = sess.differenceAmount ?? 0;
                  return (
                    <tr key={sess.id}>
                      <td>
                        <strong>{sess.registerCode}</strong>
                        <div style={{ fontSize: "0.74rem", color: "var(--pm-text-muted)" }}>
                          {sess.registerName}
                        </div>
                      </td>
                      <td className="tabular-nums">
                        {sess.openedAt} → {sess.closedAt}
                      </td>
                      <td>
                        @{sess.openedBy} / @{sess.closedBy ?? currentUsername}
                      </td>
                      <td className="tabular-nums">S/ {sess.openingBalance.toFixed(2)}</td>
                      <td className="tabular-nums">
                        S/ {(sess.expectedClosingCash ?? 0).toFixed(2)}
                      </td>
                      <td className="tabular-nums" style={{ fontWeight: 700 }}>
                        S/ {(sess.countedClosingCash ?? 0).toFixed(2)}
                      </td>
                      <td>
                        <span
                          className={`pm-badge tabular-nums ${
                            Math.abs(diff) < 0.01
                              ? "pm-badge--ok"
                              : diff > 0
                                ? "pm-badge--warn"
                                : "pm-badge--error"
                          }`}
                        >
                          {Math.abs(diff) < 0.01
                            ? "Cuadrado (0.00)"
                            : `${diff > 0 ? "+" : ""}${diff.toFixed(2)}`}
                        </span>
                      </td>
                      <td>{sess.closingNotes ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Abrir Caja */}
      {openModal && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Abrir turno de caja"
          onClick={() => setOpenModal(false)}
        >
          <div
            className="pm-modal"
            style={{ width: "min(460px, 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">Apertura de Turno de Caja</h2>
                <p className="pm-card__subtitle">
                  Responsable: @{currentUsername}
                </p>
              </div>
            </div>
            <form onSubmit={handleOpenSubmit}>
              <div className="pm-field">
                <label className="pm-label">Caja Física</label>
                <select
                  className="pm-select"
                  value={registerName}
                  onChange={(e) => setRegisterName(e.target.value)}
                >
                  <option value="Caja Principal Mostrador">CAJA-01 — Caja Principal Mostrador</option>
                  <option value="Caja Auxiliar Taller">CAJA-02 — Caja Auxiliar Taller</option>
                </select>
              </div>
              <div className="pm-field">
                <label className="pm-label">Fondo Inicial de Efectivo (Sencillo) S/</label>
                <input
                  type="number"
                  step="0.10"
                  min="0"
                  required
                  className="pm-input tabular-nums"
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setOpenModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="pm-btn pm-btn--primary">
                  Confirmar Apertura
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ingreso / Egreso Manual */}
      {movModal && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar movimiento manual de caja"
          onClick={() => setMovModal(false)}
        >
          <div
            className="pm-modal"
            style={{ width: "min(500px, 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">Registrar Ingreso o Egreso de Caja</h2>
                <p className="pm-card__subtitle">
                  Gastos menores de taller, compra de insumos, sencillo o depósito bancario
                </p>
              </div>
            </div>
            <form onSubmit={handleMovementSubmit} noValidate>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Dirección</label>
                  <select
                    className="pm-select"
                    value={movDirection}
                    onChange={(e) => {
                      const dir = e.target.value as "IN" | "OUT";
                      setMovDirection(dir);
                      setMovType(dir === "IN" ? "MANUAL_IN" : "EXPENSE_OUT");
                    }}
                  >
                    <option value="OUT">Egreso / Salida (−)</option>
                    <option value="IN">Ingreso / Entrada (+)</option>
                  </select>
                </div>
                <div className="pm-field">
                  <label className="pm-label">Tipo</label>
                  <select
                    className="pm-select"
                    value={movType}
                    onChange={(e) =>
                      setMovType(e.target.value as CashMovement["movementType"])
                    }
                  >
                    {movDirection === "OUT" ? (
                      <>
                        <option value="EXPENSE_OUT">Gasto / Caja Chica</option>
                        <option value="BANK_DEPOSIT_OUT">Depósito / Remesa a Banco</option>
                      </>
                    ) : (
                      <>
                        <option value="MANUAL_IN">Ingreso de Sencillo / Otro</option>
                        <option value="WORKSHOP_IN">Adelanto de Orden de Trabajo</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Medio de Pago</label>
                  <select
                    className="pm-select"
                    value={movMethod}
                    onChange={(e) => setMovMethod(e.target.value as PaymentMethod)}
                  >
                    <option value="CASH">Efectivo</option>
                    <option value="YAPE_PLIN">Yape / Plin</option>
                    <option value="TRANSFER">Transferencia</option>
                    <option value="CARD">Tarjeta</option>
                  </select>
                </div>
                <div className="pm-field">
                  <label className="pm-label">Monto (S/) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="pm-input tabular-nums"
                    value={movAmount}
                    onChange={(e) => setMovAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="pm-field">
                <label className="pm-label">Comprobante / Referencia *</label>
                <input
                  className="pm-input"
                  value={movRef}
                  onChange={(e) => setMovRef(e.target.value)}
                  placeholder="ej. VALE-CAJA-015 o B002-00412"
                />
              </div>

              <div className="pm-field">
                <label className="pm-label">Descripción / Motivo</label>
                <input
                  className="pm-input"
                  value={movNotes}
                  onChange={(e) => setMovNotes(e.target.value)}
                  placeholder="ej. Compra de silicona alta temperatura y movilidad"
                />
              </div>

              {movError && (
                <div
                  className="pm-badge pm-badge--error"
                  style={{
                    display: "flex",
                    width: "100%",
                    borderRadius: "8px",
                    padding: "0.55rem 0.75rem",
                    marginBottom: "0.9rem",
                    whiteSpace: "normal",
                  }}
                >
                  {movError}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setMovModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="pm-btn pm-btn--primary">
                  Registrar Movimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Arqueo y Cierre */}
      {closeModal && activeSession && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Arqueo y cierre de caja"
          onClick={() => setCloseModal(false)}
        >
          <div
            className="pm-modal"
            style={{ width: "min(500px, 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">Arqueo de Efectivo y Cierre de Turno</h2>
                <p className="pm-card__subtitle">
                  Compara el efectivo físico contado en gaveta contra el saldo del sistema
                </p>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gap: "0.35rem",
                padding: "0.8rem",
                borderRadius: "10px",
                background: "var(--pm-bg)",
                border: "1px solid var(--pm-border-subtle)",
                marginBottom: "0.95rem",
                fontSize: "0.86rem",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Fondo inicial de apertura:</span>
                <strong className="tabular-nums">
                  S/ {activeSession.openingBalance.toFixed(2)}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>(+) Ingresos en efectivo:</span>
                <strong className="tabular-nums" style={{ color: "var(--pm-status-ok)" }}>
                  + S/ {stats.cashIn.toFixed(2)}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>(−) Egresos en efectivo:</span>
                <strong className="tabular-nums" style={{ color: "var(--pm-status-error)" }}>
                  − S/ {stats.cashOut.toFixed(2)}
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  paddingTop: "0.45rem",
                  borderTop: "1px solid var(--pm-border)",
                  fontSize: "0.98rem",
                }}
              >
                <strong>Saldo Esperado en Gaveta:</strong>
                <strong className="tabular-nums">S/ {stats.expectedCash.toFixed(2)}</strong>
              </div>
            </div>

            <form onSubmit={handleCloseSubmit}>
              <div className="pm-field">
                <label className="pm-label">Efectivo Real Contado en Gaveta (S/) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  className="pm-input tabular-nums"
                  value={countedCash}
                  onChange={(e) => setCountedCash(e.target.value)}
                />
              </div>

              {closingDiff !== null && (
                <div
                  className={`pm-badge ${
                    Math.abs(closingDiff) < 0.01
                      ? "pm-badge--ok"
                      : closingDiff > 0
                        ? "pm-badge--warn"
                        : "pm-badge--error"
                  }`}
                  style={{
                    display: "flex",
                    width: "100%",
                    borderRadius: "8px",
                    padding: "0.55rem 0.75rem",
                    marginBottom: "0.9rem",
                  }}
                >
                  {Math.abs(closingDiff) < 0.01
                    ? "✓ Caja cuadrada exactamente (Diferencia S/ 0.00)"
                    : closingDiff > 0
                      ? `Sobrante detectado: + S/ ${closingDiff.toFixed(2)}`
                      : `Faltante detectado: − S/ ${Math.abs(closingDiff).toFixed(2)}`}
                </div>
              )}

              <div className="pm-field">
                <label className="pm-label">Observaciones de Cierre</label>
                <input
                  className="pm-input"
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="ej. Arqueo conforme, remesa entregada a gerencia"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setCloseModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="pm-btn pm-btn--dark">
                  Confirmar Cierre de Turno
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
