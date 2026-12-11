import { useState } from "react";
import { PaymentMethod, SunatDocument } from "../data/demoData";
import { IconPrinter } from "./Icons";

export type ReceiptFormat = "A4" | "80MM" | "58MM" | "INTERNAL";

interface ReceiptPreviewModalProps {
  doc: SunatDocument | null;
  initialFormat?: ReceiptFormat;
  onClose: () => void;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  YAPE_PLIN: "Yape / Plin",
  CARD: "Tarjeta Débito/Crédito",
  TRANSFER: "Transferencia Bancaria",
};

const FORMAT_TABS: Array<{ id: ReceiptFormat; label: string; hint: string }> = [
  { id: "A4", label: "Hoja A4", hint: "210 × 297 mm" },
  { id: "80MM", label: "Ticket 80mm", hint: "Térmica estándar" },
  { id: "58MM", label: "Ticket 58mm", hint: "Térmica compacta" },
  { id: "INTERNAL", label: "Ticket Interno", hint: "Despacho / Almacén" },
];

export function ReceiptPreviewModal({
  doc,
  initialFormat = "80MM",
  onClose,
}: ReceiptPreviewModalProps) {
  const [format, setFormat] = useState<ReceiptFormat>(initialFormat);

  if (!doc) return null;

  const docTitle =
    doc.documentType === "01"
      ? "FACTURA ELECTRÓNICA"
      : doc.documentType === "03"
        ? "BOLETA DE VENTA ELECTRÓNICA"
        : "NOTA DE VENTA INTERNA";

  const gravadoBase = doc.lines
    .filter((l) => l.taxAffectation === "10")
    .reduce((sum, l) => sum + l.qty * l.unitPrice, 0);

  const exoneradoBase = doc.lines
    .filter((l) => l.taxAffectation === "20")
    .reduce((sum, l) => sum + l.qty * l.unitPrice, 0);

  const inafectoBase = doc.lines
    .filter((l) => l.taxAffectation === "30")
    .reduce((sum, l) => sum + l.qty * l.unitPrice, 0);

  const paymentLabel = doc.paymentMethod ? PAYMENT_LABELS[doc.paymentMethod] : "Efectivo";

  return (
    <div
      className="pm-modal-backdrop pm-print-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Vista previa e impresión de comprobante"
      onClick={onClose}
    >
      <div
        className="pm-modal pm-print-modal"
        style={{ width: format === "A4" ? "min(860px, 100%)" : "min(560px, 100%)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pm-card__header pm-no-print" style={{ marginBottom: "0.75rem" }}>
          <div>
            <h2 className="pm-card__title">
              Comprobante {doc.seriesNumber} — Selector de Formato
            </h2>
            <p className="pm-card__subtitle">
              Cambia entre Hoja A4, Ticket Térmico 80mm, 58mm o Ticket Interno de Despacho
            </p>
          </div>
          <button type="button" className="pm-btn pm-btn--ghost pm-btn--sm" onClick={onClose}>
            Cerrar
          </button>
        </div>

        <div
          className="pm-no-print"
          style={{
            display: "flex",
            gap: "0.45rem",
            flexWrap: "wrap",
            marginBottom: "1rem",
            paddingBottom: "0.85rem",
            borderBottom: "1px solid var(--pm-border-subtle)",
          }}
        >
          {FORMAT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`pm-btn pm-btn--sm ${
                format === tab.id ? "pm-btn--primary" : "pm-btn--ghost"
              }`}
              onClick={() => setFormat(tab.id)}
            >
              {tab.label}
              <span style={{ opacity: 0.8, fontSize: "0.72rem", fontWeight: 500 }}>
                ({tab.hint})
              </span>
            </button>
          ))}
        </div>

        <div
          className="pm-print-stage"
          style={{
            background: "var(--pm-surface-alt)",
            border: "1px solid var(--pm-border)",
            borderRadius: "10px",
            padding: "1.1rem",
            overflowX: "auto",
            maxHeight: "65vh",
            overflowY: "auto",
          }}
        >
          {/* ================= FORMATO A4 ================= */}
          {format === "A4" && (
            <article className="pm-receipt-a4 pm-printable">
              <div className="pm-receipt-a4__top">
                <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                  <img
                    src="/brand/banner.webp"
                    alt="Paomar Motor's E.I.R.L."
                    style={{ width: "170px", height: "auto", objectFit: "contain" }}
                  />
                  <div>
                    <h3 style={{ margin: 0, color: "#0f294a", fontSize: "1.15rem" }}>
                      PAOMAR MOTOR&apos;S E.I.R.L.
                    </h3>
                    <div style={{ fontSize: "0.8rem", color: "#334155", marginTop: "0.2rem" }}>
                      Venta de Lubricantes y Repuestos · Reparación y Mantenimiento de Motores
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "#475569", marginTop: "0.25rem" }}>
                      Sede Principal — Almacén Central · Perú
                    </div>
                  </div>
                </div>

                <div className="pm-receipt-a4__ruc-box">
                  <div style={{ fontWeight: 700, fontSize: "0.84rem" }}>R.U.C. 20000000001</div>
                  <div className="pm-receipt-a4__doc-title">{docTitle}</div>
                  <div className="tabular-nums" style={{ fontWeight: 800, fontSize: "1.02rem" }}>
                    {doc.seriesNumber}
                  </div>
                </div>
              </div>

              <div className="pm-receipt-a4__meta">
                <div>
                  <strong>Cliente / Razón Social:</strong> {doc.customerName}
                </div>
                <div>
                  <strong>Documento (DNI/RUC):</strong> {doc.customerDoc}
                </div>
                <div>
                  <strong>Fecha de Emisión:</strong> {doc.issuedAt}
                </div>
                <div>
                  <strong>Condición / Pago:</strong> Contado · {paymentLabel}
                </div>
                <div>
                  <strong>Moneda:</strong> Soles (PEN)
                </div>
                <div>
                  <strong>Cajero:</strong> {doc.cashierName ?? "Mostrador POS"}
                </div>
              </div>

              <table className="pm-receipt-a4__table">
                <thead>
                  <tr>
                    <th style={{ width: "60px" }}>Cant.</th>
                    <th>Descripción del Bien / Servicio</th>
                    <th style={{ width: "130px" }}>Afectación</th>
                    <th style={{ width: "95px", textAlign: "right" }}>P. Unit</th>
                    <th style={{ width: "105px", textAlign: "right" }}>Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.lines.map((line, idx) => (
                    <tr key={`${line.name}-${idx}`}>
                      <td className="tabular-nums">{line.qty.toFixed(2)}</td>
                      <td>{line.name}</td>
                      <td>
                        {line.taxAffectation === "20"
                          ? "Exon. Amazonía (20)"
                          : line.taxAffectation === "30"
                            ? "Inafecto (30)"
                            : "Gravado 18% (10)"}
                      </td>
                      <td className="tabular-nums" style={{ textAlign: "right" }}>
                        S/ {line.unitPrice.toFixed(2)}
                      </td>
                      <td className="tabular-nums" style={{ textAlign: "right", fontWeight: 700 }}>
                        S/ {(line.qty * line.unitPrice).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pm-receipt-a4__bottom">
                <div className="pm-receipt-a4__qr-block">
                  <div className="pm-receipt-qr-placeholder" aria-hidden="true">
                    QR
                    <br />
                    SUNAT
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "#475569" }}>
                    <strong>Representación Impresa SUNAT UBL 2.1</strong>
                    <div>
                      Estado:{" "}
                      {doc.sunatStatus === "ACCEPTED"
                        ? "Aceptado por SUNAT"
                        : doc.sunatStatus === "QUEUED_OUTBOX"
                          ? "En cola de envío (Outbox)"
                          : "Rechazado"}
                    </div>
                    {exoneradoBase > 0 && (
                      <div style={{ marginTop: "0.25rem", fontWeight: 600, color: "#0f294a" }}>
                        BIENES TRANSFERIDOS EN LA AMAZONÍA PARA SER CONSUMIDOS EN LA MISMA.
                      </div>
                    )}
                  </div>
                </div>

                <div className="pm-receipt-a4__totals">
                  <div>
                    <span>Op. Gravada (10):</span>
                    <strong className="tabular-nums">S/ {gravadoBase.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>Op. Exonerada (20):</span>
                    <strong className="tabular-nums">S/ {exoneradoBase.toFixed(2)}</strong>
                  </div>
                  {inafectoBase > 0 && (
                    <div>
                      <span>Op. Inafecta (30):</span>
                      <strong className="tabular-nums">S/ {inafectoBase.toFixed(2)}</strong>
                    </div>
                  )}
                  <div>
                    <span>IGV (18%):</span>
                    <strong className="tabular-nums">S/ {doc.igv.toFixed(2)}</strong>
                  </div>
                  <div className="pm-receipt-a4__grand-total">
                    <span>IMPORTE TOTAL:</span>
                    <strong className="tabular-nums">S/ {doc.total.toFixed(2)}</strong>
                  </div>
                </div>
              </div>
            </article>
          )}

          {/* ================= FORMATO 80MM ================= */}
          {format === "80MM" && (
            <article className="pm-ticket-80mm pm-printable">
              <img
                src="/brand/banner.webp"
                alt="Paomar Motor's E.I.R.L."
                className="pm-ticket-80mm__logo"
              />
              <div style={{ textAlign: "center", marginBottom: "0.55rem" }}>
                <strong>PAOMAR MOTOR&apos;S E.I.R.L.</strong>
                <div>RUC: 20000000001 · SEDE PRINCIPAL</div>
                <div>{docTitle}</div>
                <strong style={{ fontSize: "0.92rem" }}>{doc.seriesNumber}</strong>
              </div>

              <div className="pm-ticket-divider">
                <div>CLIENTE: {doc.customerName}</div>
                <div>DOC: {doc.customerDoc}</div>
                <div>FECHA: {doc.issuedAt}</div>
                <div>PAGO: {paymentLabel}</div>
              </div>

              <div className="pm-ticket-divider">
                {doc.lines.map((line, i) => (
                  <div
                    key={`${line.name}-${i}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      marginBottom: "0.32rem",
                    }}
                  >
                    <span>
                      {line.qty}x {line.name}{" "}
                      {line.taxAffectation === "20" ? "[AMZ 20]" : "[IGV 10]"}
                    </span>
                    <strong className="tabular-nums">
                      {(line.qty * line.unitPrice).toFixed(2)}
                    </strong>
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gap: "0.18rem", textAlign: "right" }}>
                <div>OP. GRAVADA: S/ {gravadoBase.toFixed(2)}</div>
                <div>OP. EXON. AMAZONÍA: S/ {exoneradoBase.toFixed(2)}</div>
                <div>IGV (18%): S/ {doc.igv.toFixed(2)}</div>
                <strong style={{ fontSize: "0.96rem" }}>TOTAL: S/ {doc.total.toFixed(2)}</strong>
                {doc.paymentMethod === "CASH" && doc.cashReceived !== undefined && (
                  <div style={{ fontSize: "0.73rem", marginTop: "0.2rem" }}>
                    RECIBIDO: S/ {doc.cashReceived.toFixed(2)} · VUELTO: S/{" "}
                    {(doc.changeGiven ?? 0).toFixed(2)}
                  </div>
                )}
              </div>

              {exoneradoBase > 0 && (
                <p style={{ textAlign: "center", margin: "0.55rem 0 0", fontSize: "0.68rem" }}>
                  BIENES TRANSFERIDOS EN LA AMAZONÍA PARA SER CONSUMIDOS EN LA MISMA.
                </p>
              )}
              <p style={{ textAlign: "center", marginTop: "0.5rem", fontSize: "0.69rem" }}>
                Representación impresa del comprobante electrónico SUNAT.
              </p>
            </article>
          )}

          {/* ================= FORMATO 58MM ================= */}
          {format === "58MM" && (
            <article className="pm-ticket-58mm pm-printable">
              <img
                src="/brand/logo.webp"
                alt="PM"
                style={{ width: "44px", display: "block", margin: "0 auto 0.3rem" }}
              />
              <div style={{ textAlign: "center", marginBottom: "0.4rem" }}>
                <strong>PAOMAR MOTOR&apos;S EIRL</strong>
                <div>RUC 20000000001</div>
                <div>{doc.documentType === "01" ? "FACTURA ELEC." : doc.documentType === "03" ? "BOLETA ELEC." : "NOTA DE VENTA"}</div>
                <strong>{doc.seriesNumber}</strong>
              </div>

              <div className="pm-ticket-divider">
                <div>CLI: {doc.customerName}</div>
                <div>DOC: {doc.customerDoc}</div>
                <div>{doc.issuedAt} · {paymentLabel}</div>
              </div>

              <div className="pm-ticket-divider">
                {doc.lines.map((line, i) => (
                  <div key={`${line.name}-${i}`} style={{ marginBottom: "0.3rem" }}>
                    <div>{line.name}</div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>
                        {line.qty} x {line.unitPrice.toFixed(2)}{" "}
                        {line.taxAffectation === "20" ? "(EX)" : "(18%)"}
                      </span>
                      <strong>{(line.qty * line.unitPrice).toFixed(2)}</strong>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gap: "0.14rem", textAlign: "right" }}>
                <div>SUBTOTAL: {doc.subtotal.toFixed(2)}</div>
                <div>IGV 18%: {doc.igv.toFixed(2)}</div>
                <strong style={{ fontSize: "0.86rem" }}>TOTAL S/ {doc.total.toFixed(2)}</strong>
              </div>
              <p style={{ textAlign: "center", margin: "0.45rem 0 0", fontSize: "0.62rem" }}>
                Gracias por su preferencia · Paomar Motor&apos;s
              </p>
            </article>
          )}

          {/* ================= TICKET INTERNO ================= */}
          {format === "INTERNAL" && (
            <article className="pm-ticket-80mm pm-ticket-internal pm-printable">
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.55rem" }}>
                <img src="/brand/logo.webp" alt="PM" style={{ width: "42px", height: "42px" }} />
                <div>
                  <strong style={{ fontSize: "0.88rem" }}>TICKET INTERNO DE DESPACHO</strong>
                  <div style={{ fontSize: "0.7rem" }}>NO VÁLIDO COMO COMPROBANTE SUNAT</div>
                </div>
              </div>

              <div className="pm-ticket-divider">
                <div>
                  <strong>REF. INTERNA:</strong> INT-{doc.seriesNumber}
                </div>
                <div>
                  <strong>FECHA / HORA:</strong> {doc.issuedAt}
                </div>
                <div>
                  <strong>CLIENTE / RETIRA:</strong> {doc.customerName}
                </div>
                <div>
                  <strong>PAGO:</strong> {paymentLabel} · CAJERO: {doc.cashierName ?? "POS"}
                </div>
              </div>

              <div className="pm-ticket-divider">
                <strong style={{ display: "block", marginBottom: "0.3rem" }}>
                  DETALLE PARA ENTREGA EN ALMACÉN / MOSTRADOR:
                </strong>
                {doc.lines.map((line, i) => (
                  <div
                    key={`${line.name}-${i}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      marginBottom: "0.3rem",
                    }}
                  >
                    <span>
                      [ ] {line.qty}x {line.name}
                    </span>
                    <strong className="tabular-nums">
                      S/ {(line.qty * line.unitPrice).toFixed(2)}
                    </strong>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                <span>TOTAL REFERENCIAL:</span>
                <span className="tabular-nums">S/ {doc.total.toFixed(2)}</span>
              </div>

              <div
                style={{
                  marginTop: "1.2rem",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "0.8rem",
                  textAlign: "center",
                  fontSize: "0.68rem",
                }}
              >
                <div style={{ borderTop: "1px solid #334155", paddingTop: "0.25rem" }}>
                  Entregado por (Almacén)
                </div>
                <div style={{ borderTop: "1px solid #334155", paddingTop: "0.25rem" }}>
                  Recibido conforme
                </div>
              </div>
            </article>
          )}
        </div>

        <div
          className="pm-no-print"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.5rem",
            marginTop: "1rem",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: "0.78rem", color: "var(--pm-text-muted)" }}>
            Formato activo: <strong>{FORMAT_TABS.find((t) => t.id === format)?.label}</strong>
          </span>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button type="button" className="pm-btn pm-btn--ghost" onClick={onClose}>
              Cerrar
            </button>
            <button
              type="button"
              className="pm-btn pm-btn--primary"
              onClick={() => window.print()}
            >
              <IconPrinter size={16} /> Imprimir ({FORMAT_TABS.find((t) => t.id === format)?.label})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
