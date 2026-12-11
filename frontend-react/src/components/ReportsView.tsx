import { useState } from "react";
import { OmniboxItem } from "../api/client";
import {
  CashSession,
  CustomerProfile,
  PaymentMethod,
  SunatDocument,
  WorkOrderCard,
} from "../data/demoData";
import { IconBarChart } from "./Icons";

interface ReportsViewProps {
  invoices: SunatDocument[];
  cashSessions: CashSession[];
  workOrders: WorkOrderCard[];
  catalog: OmniboxItem[];
  customers: CustomerProfile[];
}

type ReportTab = "sales" | "sunat" | "inventory" | "workshop";

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  YAPE_PLIN: "Yape / Plin",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
};

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? "");
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvContent = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsView({
  invoices,
  cashSessions,
  workOrders,
  catalog,
  customers,
}: ReportsViewProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>("sales");

  // Métricas de ventas
  const totalSales = invoices.reduce((s, d) => s + d.total, 0);
  const totalIgv = invoices.reduce((s, d) => s + d.igv, 0);
  const totalSubtotal = invoices.reduce((s, d) => s + d.subtotal, 0);
  const totalExonerado = invoices.reduce((s, d) => {
    const exoLines = d.lines
      .filter((l) => l.taxAffectation === "20")
      .reduce((acc, l) => acc + l.qty * l.unitPrice, 0);
    return s + exoLines;
  }, 0);

  const byPaymentMethod: Record<PaymentMethod, number> = {
    CASH: 0,
    YAPE_PLIN: 0,
    CARD: 0,
    TRANSFER: 0,
  };
  invoices.forEach((doc) => {
    const pm = doc.paymentMethod ?? "CASH";
    byPaymentMethod[pm] += doc.total;
  });

  // Métricas de inventario
  const physicalProducts = catalog.filter((c) => c.item_type !== "SERVICE");
  const totalInventoryValue = physicalProducts.reduce(
    (s, c) => s + Number(c.physical_qty) * Number(c.sale_price),
    0
  );
  const lowStockItems = physicalProducts.filter((c) => Number(c.available_qty) <= 3);

  // Métricas de taller por técnico
  const techMap = new Map<string, { count: number; total: number; billed: number }>();
  workOrders.forEach((wo) => {
    const current = techMap.get(wo.technician) ?? { count: 0, total: 0, billed: 0 };
    current.count += 1;
    current.total += wo.estimatedTotal;
    if (wo.billedInvoiceNumber) current.billed += 1;
    techMap.set(wo.technician, current);
  });
  const techSummary = Array.from(techMap.entries());

  const handleExportSunatCsv = () => {
    downloadCsv(
      `registro_ventas_sunat_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Fecha",
        "Tipo",
        "Serie-Numero",
        "Doc Cliente",
        "Cliente / Razon Social",
        "Medio Pago",
        "Subtotal",
        "IGV",
        "Total",
        "Afectacion",
        "Estado SUNAT",
      ],
      invoices.map((d) => [
        d.issuedAt,
        d.documentType === "01" ? "Factura (01)" : d.documentType === "03" ? "Boleta (03)" : "Nota Venta",
        d.seriesNumber,
        d.customerDoc,
        d.customerName,
        PAYMENT_LABELS[d.paymentMethod ?? "CASH"],
        d.subtotal.toFixed(2),
        d.igv.toFixed(2),
        d.total.toFixed(2),
        d.taxSummary,
        d.sunatStatus,
      ])
    );
  };

  const handleExportInventoryCsv = () => {
    downloadCsv(
      `inventario_valorizado_${new Date().toISOString().slice(0, 10)}.csv`,
      ["SKU", "OEM", "Producto", "Tipo", "Stock Fisico", "Reservado OT", "Disponible", "Precio Venta", "Valorizado"],
      physicalProducts.map((c) => {
        const phys = Number(c.physical_qty);
        const price = Number(c.sale_price);
        return [
          c.sku,
          c.oem_code ?? "",
          c.name,
          c.item_type === "LUBRICANT_BULK" ? "Lubricante" : "Repuesto",
          phys.toFixed(2),
          Number(c.reserved_qty).toFixed(2),
          Number(c.available_qty).toFixed(2),
          price.toFixed(2),
          (phys * price).toFixed(2),
        ];
      })
    );
  };

  return (
    <section aria-label="Reportes Gerenciales y Contables" style={{ display: "grid", gap: "1rem" }}>
      {/* KPIs Generales */}
      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Facturación Total</span>
            <IconBarChart size={16} />
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalSales.toFixed(2)}</div>
          <span className="pm-badge pm-badge--ok">{invoices.length} comprobante(s)</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>IGV Recaudado / Amazonía</span>
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalIgv.toFixed(2)}</div>
          <span className="pm-badge pm-badge--info">
            Exonerado (20): S/ {totalExonerado.toFixed(2)}
          </span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Inventario Valorizado</span>
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalInventoryValue.toFixed(2)}</div>
          <span className={`pm-badge ${lowStockItems.length > 0 ? "pm-badge--warn" : "pm-badge--ok"}`}>
            {lowStockItems.length} producto(s) con stock crítico
          </span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Cartera y Taller</span>
          </div>
          <div className="pm-kpi__value tabular-nums">{workOrders.length} OTs</div>
          <span className="pm-badge pm-badge--neutral">{customers.length} clientes registrados</span>
        </div>
      </div>

      {/* Pestañas de Reportes */}
      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Centro de Reportes Gerenciales y Contables</h2>
            <p className="pm-card__subtitle">
              Analiza ventas por medio de pago, exporta el Registro de Ventas para tu contador y controla el stock crítico.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${activeTab === "sales" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setActiveTab("sales")}
            >
              Ventas y Caja
            </button>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${activeTab === "sunat" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setActiveTab("sunat")}
            >
              Registro SUNAT
            </button>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${activeTab === "inventory" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setActiveTab("inventory")}
            >
              Inventario Valorizado
            </button>
            <button
              type="button"
              className={`pm-btn pm-btn--sm ${activeTab === "workshop" ? "pm-btn--primary" : "pm-btn--ghost"}`}
              onClick={() => setActiveTab("workshop")}
            >
              Productividad Taller
            </button>
          </div>
        </div>

        {/* TAB 1: Ventas y Caja */}
        {activeTab === "sales" && (
          <div style={{ display: "grid", gap: "1rem" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((pm) => (
                <div
                  key={pm}
                  style={{
                    padding: "0.85rem",
                    borderRadius: "10px",
                    border: "1px solid var(--pm-border)",
                    background: "var(--pm-surface-alt)",
                  }}
                >
                  <div style={{ fontSize: "0.78rem", color: "var(--pm-text-muted)" }}>
                    {PAYMENT_LABELS[pm]}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: "1.2rem", fontWeight: 800, marginTop: "0.2rem" }}>
                    S/ {byPaymentMethod[pm].toFixed(2)}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <h3 style={{ fontSize: "0.92rem", marginBottom: "0.5rem" }}>Historial de Turnos y Arqueos de Caja</h3>
              <div className="pm-table-wrap">
                <table className="pm-table">
                  <thead>
                    <tr>
                      <th>Caja / Turno</th>
                      <th>Estado</th>
                      <th>Apertura</th>
                      <th>Movimientos</th>
                      <th>Diferencia Arqueo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cashSessions.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.registerCode}</strong> · {s.openedBy}
                          <div style={{ fontSize: "0.74rem", color: "var(--pm-text-muted)" }}>
                            Abierto: {s.openedAt}
                            {s.closedAt ? ` · Cerrado: ${s.closedAt}` : ""}
                          </div>
                        </td>
                        <td>
                          <span className={`pm-badge ${s.status === "OPEN" ? "pm-badge--ok" : "pm-badge--neutral"}`}>
                            {s.status === "OPEN" ? "Abierta" : "Cerrada"}
                          </span>
                        </td>
                        <td className="tabular-nums">S/ {s.openingBalance.toFixed(2)}</td>
                        <td className="tabular-nums">{s.movements.length} reg.</td>
                        <td className="tabular-nums">
                          {s.differenceAmount !== undefined ? (
                            <span
                              className={`pm-badge ${
                                s.differenceAmount === 0
                                  ? "pm-badge--ok"
                                  : s.differenceAmount > 0
                                    ? "pm-badge--info"
                                    : "pm-badge--error"
                              }`}
                            >
                              {s.differenceAmount >= 0 ? "+" : ""}S/ {s.differenceAmount.toFixed(2)}
                            </span>
                          ) : (
                            <span style={{ color: "var(--pm-text-muted)" }}>En curso</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Registro SUNAT */}
        {activeTab === "sunat" && (
          <div style={{ display: "grid", gap: "0.85rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <div style={{ fontSize: "0.84rem", color: "var(--pm-text-muted)" }}>
                Subtotal acumulado: <strong>S/ {totalSubtotal.toFixed(2)}</strong> · IGV:{" "}
                <strong>S/ {totalIgv.toFixed(2)}</strong> · Total: <strong>S/ {totalSales.toFixed(2)}</strong>
              </div>
              <button type="button" className="pm-btn pm-btn--primary pm-btn--sm" onClick={handleExportSunatCsv}>
                Exportar Registro SUNAT (Excel / CSV)
              </button>
            </div>

            <div className="pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Comprobante</th>
                    <th>Cliente</th>
                    <th>Afectación</th>
                    <th>Subtotal</th>
                    <th>IGV</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((d) => (
                    <tr key={d.id}>
                      <td>{d.issuedAt}</td>
                      <td>
                        <strong>{d.seriesNumber}</strong>
                      </td>
                      <td>
                        <div>{d.customerName}</div>
                        <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                          Doc: {d.customerDoc}
                        </div>
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--neutral">{d.taxSummary}</span>
                      </td>
                      <td className="tabular-nums">S/ {d.subtotal.toFixed(2)}</td>
                      <td className="tabular-nums">S/ {d.igv.toFixed(2)}</td>
                      <td className="tabular-nums" style={{ fontWeight: 700 }}>
                        S/ {d.total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Inventario Valorizado */}
        {activeTab === "inventory" && (
          <div style={{ display: "grid", gap: "0.85rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <div style={{ fontSize: "0.84rem", color: "var(--pm-text-muted)" }}>
                Valor total estimado a precio de venta: <strong>S/ {totalInventoryValue.toFixed(2)}</strong>
              </div>
              <button type="button" className="pm-btn pm-btn--primary pm-btn--sm" onClick={handleExportInventoryCsv}>
                Exportar Inventario (Excel / CSV)
              </button>
            </div>

            <div className="pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>SKU / Producto</th>
                    <th>Físico</th>
                    <th>Reservado OT</th>
                    <th>Disponible</th>
                    <th>P. Venta</th>
                    <th>Valorizado</th>
                  </tr>
                </thead>
                <tbody>
                  {physicalProducts.map((c) => {
                    const phys = Number(c.physical_qty);
                    const avail = Number(c.available_qty);
                    const price = Number(c.sale_price);
                    return (
                      <tr key={c.catalog_item_id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{c.name}</div>
                          <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                            {c.sku}
                            {c.oem_code ? ` · OEM: ${c.oem_code}` : ""}
                          </div>
                        </td>
                        <td className="tabular-nums">{phys}</td>
                        <td className="tabular-nums">{Number(c.reserved_qty)}</td>
                        <td className="tabular-nums">
                          <span
                            className={`pm-badge ${
                              avail === 0 ? "pm-badge--error" : avail <= 3 ? "pm-badge--warn" : "pm-badge--ok"
                            }`}
                          >
                            {avail}
                          </span>
                        </td>
                        <td className="tabular-nums">S/ {price.toFixed(2)}</td>
                        <td className="tabular-nums" style={{ fontWeight: 700 }}>
                          S/ {(phys * price).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: Productividad de Taller */}
        {activeTab === "workshop" && (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Técnico / Mecánico</th>
                  <th>Órdenes Asignadas</th>
                  <th>OTs Facturadas</th>
                  <th>Monto Estimado / Generado</th>
                </tr>
              </thead>
              <tbody>
                {techSummary.map(([tech, stats]) => (
                  <tr key={tech}>
                    <td style={{ fontWeight: 700 }}>{tech}</td>
                    <td className="tabular-nums">{stats.count}</td>
                    <td className="tabular-nums">{stats.billed}</td>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>
                      S/ {stats.total.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
