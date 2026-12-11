import { useState } from "react";
import { SunatDocument } from "../data/demoData";
import { IconPrinter } from "./Icons";
import { ReceiptFormat, ReceiptPreviewModal } from "./ReceiptPreviewModal";

interface InvoicesViewProps {
  invoices: SunatDocument[];
  onIssueCreditNote: (
    originalDoc: SunatDocument,
    reasonCode: string,
    reasonLabel: string,
    returnStock: boolean,
    refundCash: boolean
  ) => void;
}

const CREDIT_NOTE_REASONS = [
  { code: "01", label: "Anulación de la operación" },
  { code: "06", label: "Devolución total de repuestos" },
  { code: "07", label: "Devolución parcial / cambio de repuesto" },
  { code: "03", label: "Corrección por error en la descripción" },
];

export function InvoicesView({ invoices, onIssueCreditNote }: InvoicesViewProps) {
  const [selectedDoc, setSelectedDoc] = useState<SunatDocument | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<ReceiptFormat>("A4");
  const [creditTarget, setCreditTarget] = useState<SunatDocument | null>(null);
  const [reasonCode, setReasonCode] = useState("01");
  const [returnStock, setReturnStock] = useState(true);
  const [refundCash, setRefundCash] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const openPreview = (doc: SunatDocument, format: ReceiptFormat) => {
    setSelectedFormat(format);
    setSelectedDoc(doc);
  };

  const handleConfirmCreditNote = () => {
    if (!creditTarget) return;
    const reasonObj =
      CREDIT_NOTE_REASONS.find((r) => r.code === reasonCode) ?? CREDIT_NOTE_REASONS[0];
    onIssueCreditNote(creditTarget, reasonObj.code, reasonObj.label, returnStock, refundCash);
    setFeedback(
      `Nota de Crédito emitida para ${creditTarget.seriesNumber} (${reasonObj.label}).${
        returnStock ? " Stock devuelto al Kardex." : ""
      }`
    );
    setCreditTarget(null);
  };

  return (
    <section aria-label="Comprobantes Electrónicos SUNAT" className="pm-card">
      <div className="pm-card__header">
        <div>
          <h2 className="pm-card__title">Comprobantes Electrónicos SUNAT &amp; Notas de Crédito</h2>
          <p className="pm-card__subtitle">
            Impresión en A4, 80mm, 58mm, Ticket Interno y emisión de Notas de Crédito (07) con retorno automático de stock.
          </p>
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
              <th>Fecha</th>
              <th>Comprobante</th>
              <th>Cliente</th>
              <th>Afectación IGV</th>
              <th>Total</th>
              <th>Estado SUNAT</th>
              <th>Impresión y Acciones</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((doc) => {
              const canIssueCreditNote =
                (doc.documentType === "01" || doc.documentType === "03") &&
                doc.sunatStatus !== "VOIDED";

              return (
                <tr key={doc.id}>
                  <td className="tabular-nums">{doc.issuedAt}</td>
                  <td>
                    <strong className="tabular-nums">{doc.seriesNumber}</strong>
                    <div style={{ fontSize: "0.74rem", color: "var(--pm-text-muted)" }}>
                      {doc.documentType === "01"
                        ? "Factura Electrónica (01)"
                        : doc.documentType === "03"
                          ? "Boleta Electrónica (03)"
                          : doc.documentType === "07"
                            ? `Nota de Crédito (07) · Ref: ${doc.relatedSeriesNumber ?? "—"}`
                            : "Nota de Venta Interna (NV)"}
                    </div>
                    {doc.creditNoteReason && (
                      <div style={{ fontSize: "0.72rem", color: "var(--pm-text-muted)" }}>
                        Motivo: {doc.creditNoteReason}
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>{doc.customerName}</strong>
                    <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                      Doc: {doc.customerDoc}
                    </div>
                  </td>
                  <td>
                    <span className="pm-badge pm-badge--neutral">{doc.taxSummary}</span>
                  </td>
                  <td className="tabular-nums" style={{ fontWeight: 700 }}>
                    {doc.documentType === "07" ? "-" : ""}S/ {Math.abs(doc.total).toFixed(2)}
                  </td>
                  <td>
                    <span
                      className={`pm-badge ${
                        doc.sunatStatus === "ACCEPTED"
                          ? "pm-badge--ok"
                          : doc.sunatStatus === "QUEUED_OUTBOX"
                            ? "pm-badge--warn"
                            : "pm-badge--error"
                      }`}
                    >
                      {doc.sunatStatus === "ACCEPTED" && "Aceptado SUNAT"}
                      {doc.sunatStatus === "QUEUED_OUTBOX" && "En Cola SUNAT"}
                      {doc.sunatStatus === "REJECTED" && "Rechazado"}
                      {doc.sunatStatus === "VOIDED" && "Anulado (NC)"}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        onClick={() => openPreview(doc, "A4")}
                      >
                        A4
                      </button>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        onClick={() => openPreview(doc, "80MM")}
                      >
                        80mm
                      </button>
                      <button
                        type="button"
                        className="pm-btn pm-btn--primary pm-btn--sm"
                        onClick={() => openPreview(doc, "INTERNAL")}
                      >
                        <IconPrinter size={13} /> Interno
                      </button>
                      {canIssueCreditNote && (
                        <button
                          type="button"
                          className="pm-btn pm-btn--ghost pm-btn--sm"
                          style={{ color: "var(--pm-danger, #dc2626)" }}
                          onClick={() => {
                            setCreditTarget(doc);
                            setReasonCode("01");
                            setReturnStock(true);
                            setRefundCash(true);
                          }}
                        >
                          Nota de Crédito
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal Emitir Nota de Crédito (07) */}
      {creditTarget && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Emitir Nota de Crédito SUNAT"
          onClick={() => setCreditTarget(null)}
        >
          <div className="pm-modal" style={{ maxWidth: "490px" }} onClick={(e) => e.stopPropagation()}>
            <div className="pm-card__header">
              <div>
                <h3 className="pm-card__title">Emitir Nota de Crédito (07)</h3>
                <p className="pm-card__subtitle">
                  Comprobante afectado: <strong>{creditTarget.seriesNumber}</strong> ·{" "}
                  {creditTarget.customerName} (S/ {creditTarget.total.toFixed(2)})
                </p>
              </div>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setCreditTarget(null)}
              >
                Cerrar
              </button>
            </div>

            <div style={{ display: "grid", gap: "0.8rem" }}>
              <div>
                <label className="pm-label">Motivo SUNAT (Catálogo 09)</label>
                <select
                  className="pm-select"
                  value={reasonCode}
                  onChange={(e) => setReasonCode(e.target.value)}
                >
                  {CREDIT_NOTE_REASONS.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.code} — {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={returnStock}
                  onChange={(e) => setReturnStock(e.target.checked)}
                />
                Devolver repuestos/lubricantes al stock y registrar ingreso en Kardex
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={refundCash}
                  onChange={(e) => setRefundCash(e.target.checked)}
                />
                Registrar devolución de dinero (egreso) en el turno de Caja abierto
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.3rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setCreditTarget(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pm-btn pm-btn--primary"
                  onClick={handleConfirmCreditNote}
                >
                  Confirmar Nota de Crédito
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ReceiptPreviewModal
        key={selectedDoc ? `${selectedDoc.id}-${selectedFormat}` : "closed"}
        doc={selectedDoc}
        initialFormat={selectedFormat}
        onClose={() => setSelectedDoc(null)}
      />
    </section>
  );
}
