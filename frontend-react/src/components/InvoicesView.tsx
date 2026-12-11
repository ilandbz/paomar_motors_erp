import { useState } from "react";
import { SunatDocument } from "../data/demoData";
import { IconPrinter } from "./Icons";
import { ReceiptFormat, ReceiptPreviewModal } from "./ReceiptPreviewModal";

interface InvoicesViewProps {
  invoices: SunatDocument[];
}

export function InvoicesView({ invoices }: InvoicesViewProps) {
  const [selectedDoc, setSelectedDoc] = useState<SunatDocument | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<ReceiptFormat>("A4");

  const openPreview = (doc: SunatDocument, format: ReceiptFormat) => {
    setSelectedFormat(format);
    setSelectedDoc(doc);
  };

  return (
    <section aria-label="Comprobantes Electrónicos SUNAT" className="pm-card">
      <div className="pm-card__header">
        <div>
          <h2 className="pm-card__title">Comprobantes Electrónicos SUNAT &amp; Tickets</h2>
          <p className="pm-card__subtitle">
            Visualización e impresión en formatos A4, 80mm, 58mm y Ticket Interno de Despacho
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
              <th>Total</th>
              <th>Estado SUNAT</th>
              <th>Formatos de Impresión</th>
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
                      className="pm-btn pm-btn--ghost pm-btn--sm"
                      onClick={() => openPreview(doc, "58MM")}
                    >
                      58mm
                    </button>
                    <button
                      type="button"
                      className="pm-btn pm-btn--primary pm-btn--sm"
                      onClick={() => openPreview(doc, "INTERNAL")}
                    >
                      <IconPrinter size={13} /> Interno
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReceiptPreviewModal
        key={selectedDoc ? `${selectedDoc.id}-${selectedFormat}` : "closed"}
        doc={selectedDoc}
        initialFormat={selectedFormat}
        onClose={() => setSelectedDoc(null)}
      />
    </section>
  );
}
