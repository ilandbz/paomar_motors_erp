import { useState } from "react";
import { SunatDocument } from "../data/demoData";

interface InvoicesViewProps {
  invoices: SunatDocument[];
}

export function InvoicesView({ invoices }: InvoicesViewProps) {
  const [selectedDoc, setSelectedDoc] = useState<SunatDocument | null>(null);

  return (
    <section aria-label="Comprobantes Electrónicos SUNAT" className="pm-card">
      <div className="pm-card__header">
        <div>
          <h2 className="pm-card__title">Comprobantes Electrónicos SUNAT &amp; Notas de Venta</h2>
          <p className="pm-card__subtitle">
            Cola Transactional Outbox hacia Worker Go (XMLDSig UBL 2.1 + Exoneración Ley de Amazonía)
          </p>
        </div>
      </div>

      <div className="pm-table-wrap">
        <table className="pm-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Comprobante</th>
              <th>Cliente</th>
              <th>Afectación IGV</th>
              <th>Subtotal</th>
              <th>IGV</th>
              <th>Total</th>
              <th>Estado SUNAT</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {invoices.map((doc) => (
              <tr key={doc.id}>
                <td className="tabular-nums">{doc.issuedAt}</td>
                <td>
                  <strong className="tabular-nums">{doc.seriesNumber}</strong>
                  <div style={{ fontSize: "0.74rem", color: "var(--pm-text-muted)" }}>
                    {doc.documentType === "01"
                      ? "Factura Electrónica (01)"
                      : doc.documentType === "03"
                        ? "Boleta Electrónica (03)"
                        : "Nota de Venta Interna (NV)"}
                  </div>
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
                <td className="tabular-nums">S/ {doc.subtotal.toFixed(2)}</td>
                <td className="tabular-nums">S/ {doc.igv.toFixed(2)}</td>
                <td className="tabular-nums" style={{ fontWeight: 700 }}>
                  S/ {doc.total.toFixed(2)}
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
                    {doc.sunatStatus === "QUEUED_OUTBOX" && "En Cola Outbox"}
                    {doc.sunatStatus === "REJECTED" && "Rechazado"}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost pm-btn--sm"
                    onClick={() => setSelectedDoc(doc)}
                  >
                    Ver Ticket 80mm
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedDoc && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa ticket térmico 80mm"
          onClick={() => setSelectedDoc(null)}
        >
          <div
            className="pm-modal"
            style={{ width: "min(410px, 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-ticket-80mm">
              <img
                src="/brand/banner.webp"
                alt="Paomar Motor's E.I.R.L."
                className="pm-ticket-80mm__logo"
              />
              <div style={{ textAlign: "center", marginBottom: "0.6rem" }}>
                <strong>PAOMAR MOTOR&apos;S E.I.R.L.</strong>
                <div>RUC: 20000000001 · SEDE PRINCIPAL</div>
                <div>
                  {selectedDoc.documentType === "01"
                    ? "FACTURA ELECTRÓNICA"
                    : selectedDoc.documentType === "03"
                      ? "BOLETA DE VENTA ELECTRÓNICA"
                      : "NOTA DE VENTA INTERNA"}
                </div>
                <strong>{selectedDoc.seriesNumber}</strong>
              </div>

              <div style={{ borderTop: "1px dashed #94a3b8", paddingTop: "0.5rem" }}>
                <div>Cliente: {selectedDoc.customerName}</div>
                <div>Doc: {selectedDoc.customerDoc}</div>
                <div>Fecha: {selectedDoc.issuedAt}</div>
              </div>

              <div
                style={{
                  borderTop: "1px dashed #94a3b8",
                  borderBottom: "1px dashed #94a3b8",
                  margin: "0.6rem 0",
                  padding: "0.5rem 0",
                }}
              >
                {selectedDoc.lines.map((line, i) => (
                  <div
                    key={`${line.name}-${i}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      marginBottom: "0.35rem",
                    }}
                  >
                    <span>
                      {line.qty}x {line.name}{" "}
                      {line.taxAffectation === "20" ? "[EXON. AMAZONÍA]" : "[IGV 18%]"}
                    </span>
                    <strong className="tabular-nums">
                      {(line.qty * line.unitPrice).toFixed(2)}
                    </strong>
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gap: "0.2rem", textAlign: "right" }}>
                <div>OP. GRAVADA / EXON.: S/ {selectedDoc.subtotal.toFixed(2)}</div>
                <div>IGV (18%): S/ {selectedDoc.igv.toFixed(2)}</div>
                <strong style={{ fontSize: "0.95rem" }}>
                  TOTAL: S/ {selectedDoc.total.toFixed(2)}
                </strong>
              </div>

              <p style={{ textAlign: "center", marginTop: "0.75rem", fontSize: "0.7rem" }}>
                Representación impresa del comprobante electrónico SUNAT.
              </p>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1rem" }}>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => window.print()}
              >
                Imprimir
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--primary pm-btn--sm"
                onClick={() => setSelectedDoc(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
