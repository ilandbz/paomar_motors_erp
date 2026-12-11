import { OmniboxItem } from "../api/client";
import { SunatDocument, WorkOrderCard } from "../data/demoData";
import { IconBoxes, IconPos, IconReceipt, IconWallet, IconWrench } from "./Icons";

interface DashboardOverviewProps {
  catalog: OmniboxItem[];
  workOrders: WorkOrderCard[];
  invoices: SunatDocument[];
  onNavigate: (tab: "dashboard" | "pos" | "cash" | "workshop" | "inventory" | "invoices") => void;
}

export function DashboardOverview({
  catalog,
  workOrders,
  invoices,
  onNavigate,
}: DashboardOverviewProps) {
  const totalSalesToday = invoices.reduce((sum, inv) => sum + inv.total, 0);
  const activeOrders = workOrders.filter((o) => o.status !== "READY_FOR_DELIVERY").length;
  const readyOrders = workOrders.filter((o) => o.status === "READY_FOR_DELIVERY").length;
  const lowStockItems = catalog.filter(
    (item) => item.item_type !== "SERVICE" && Number(item.available_qty) <= 3
  );
  const acceptedSunat = invoices.filter((i) => i.sunatStatus === "ACCEPTED").length;

  return (
    <section aria-label="Panel General Operativo">
      <div className="pm-kpi-grid">
        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Ventas del Día (POS + OT)</span>
            <IconPos size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">
            S/ {totalSalesToday.toFixed(2)}
          </div>
          <span className="pm-badge pm-badge--ok" style={{ width: "fit-content" }}>
            {invoices.length} comprobantes emitidos
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Órdenes en Taller (Bahías)</span>
            <IconWrench size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">{activeOrders}</div>
          <span className="pm-badge pm-badge--brand" style={{ width: "fit-content" }}>
            {readyOrders} listo(s) para entrega
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Alertas de Stock Disponible</span>
            <IconBoxes size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">{lowStockItems.length}</div>
          <span
            className={`pm-badge ${lowStockItems.length > 0 ? "pm-badge--warn" : "pm-badge--ok"}`}
            style={{ width: "fit-content" }}
          >
            {lowStockItems.length > 0
              ? "Revisar reservas vs disponible"
              : "Stock óptimo en anaquel"}
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Facturación SUNAT / Outbox</span>
            <IconReceipt size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">
            {acceptedSunat}/{invoices.length}
          </div>
          <span className="pm-badge pm-badge--ok" style={{ width: "fit-content" }}>
            Soporte Gravado 10 y Amazonía 20
          </span>
        </article>
      </div>

      <div className="pm-dashboard-grid">
        <div className="pm-card">
          <div className="pm-card__header">
            <div>
              <h2 className="pm-card__title">Órdenes de Trabajo Recientes</h2>
              <p className="pm-card__subtitle">
                Seguimiento en vivo de bahías, reservas de repuestos y vales de lubricantes
              </p>
            </div>
            <button
              type="button"
              className="pm-btn pm-btn--primary pm-btn--sm"
              onClick={() => onNavigate("workshop")}
            >
              Abrir Kanban Taller
            </button>
          </div>

          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>OT / Placa</th>
                  <th>Vehículo &amp; Cliente</th>
                  <th>Flujo Mixto</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {workOrders.slice(0, 5).map((ot) => (
                  <tr key={ot.id}>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                        <span className="pm-plate" style={{ width: "fit-content" }}>
                          {ot.plate}
                        </span>
                        <span style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>
                          {ot.orderNumber}
                        </span>
                      </div>
                    </td>
                    <td>
                      <strong>{ot.vehicle}</strong>
                      <div style={{ fontSize: "0.78rem", color: "var(--pm-text-muted)" }}>
                        {ot.customerName}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                        <span className="pm-badge pm-badge--brand">
                          Res: {ot.reservedPartsCount}
                        </span>
                        <span className="pm-badge pm-badge--neutral">
                          Vales: {ot.vouchersCount}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`pm-badge ${
                          ot.status === "READY_FOR_DELIVERY"
                            ? "pm-badge--ok"
                            : ot.status === "WAITING_PARTS"
                              ? "pm-badge--warn"
                              : "pm-badge--brand"
                        }`}
                      >
                        {ot.status === "RECEPTION" && "Recepción"}
                        {ot.status === "DIAGNOSIS" && "Diagnóstico"}
                        {ot.status === "WAITING_PARTS" && "Esperando Rep."}
                        {ot.status === "IN_REPAIR" && "En Reparación"}
                        {ot.status === "READY_FOR_DELIVERY" && "Listo Entrega"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="pm-card">
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">Stock Crítico / Comprometido</h2>
                <p className="pm-card__subtitle">
                  Disponible = Físico − Reservado en OT
                </p>
              </div>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => onNavigate("inventory")}
              >
                Ver Kardex
              </button>
            </div>

            {lowStockItems.length === 0 ? (
              <p style={{ color: "var(--pm-text-muted)", margin: 0 }}>
                Sin alertas de stock crítico.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                {lowStockItems.map((item) => {
                  const avail = Number(item.available_qty);
                  return (
                    <div
                      key={item.catalog_item_id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.75rem",
                        padding: "0.65rem 0.75rem",
                        borderRadius: "9px",
                        border: "1px solid var(--pm-border-subtle)",
                        background: "var(--pm-bg)",
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: "0.86rem" }}>{item.name}</strong>
                        <div style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>
                          SKU {item.sku} · Anaquel {item.shelf_location ?? "N/A"} · Reservado:{" "}
                          {item.reserved_qty}
                        </div>
                      </div>
                      <span
                        className={`pm-badge tabular-nums ${
                          avail <= 0 ? "pm-badge--error" : "pm-badge--warn"
                        }`}
                      >
                        Disp: {avail.toFixed(0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pm-card">
            <div className="pm-card__header" style={{ marginBottom: "0.65rem" }}>
              <h2 className="pm-card__title">Accesos Rápidos de Mostrador</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
              <button
                type="button"
                className="pm-btn pm-btn--primary"
                onClick={() => onNavigate("pos")}
              >
                <IconPos size={16} /> Nueva Venta POS
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--dark"
                onClick={() => onNavigate("workshop")}
              >
                <IconWrench size={16} /> Recepcionar OT
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--ghost"
                onClick={() => onNavigate("inventory")}
              >
                <IconBoxes size={16} /> Inventario &amp; Kardex
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--ghost"
                onClick={() => onNavigate("invoices")}
              >
                <IconReceipt size={16} /> Comprobantes SUNAT
              </button>
              <button
                type="button"
                className="pm-btn pm-btn--ghost"
                style={{ gridColumn: "1 / -1" }}
                onClick={() => onNavigate("cash")}
              >
                <IconWallet size={16} /> Caja, Movimientos &amp; Arqueo de Turno
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
