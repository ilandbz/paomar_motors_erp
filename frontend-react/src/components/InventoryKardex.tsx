import { useState } from "react";
import { OmniboxItem } from "../api/client";
import { KardexEntry } from "../data/demoData";

interface InventoryKardexProps {
  catalog: OmniboxItem[];
  kardex: KardexEntry[];
  onAddToPos: (item: OmniboxItem) => void;
}

export function InventoryKardex({ catalog, kardex, onAddToPos }: InventoryKardexProps) {
  const [subTab, setSubTab] = useState<"stock" | "kardex">("stock");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "PART" | "LUBRICANT_BULK" | "SERVICE">("ALL");

  const filtered = catalog.filter((item) => {
    if (typeFilter !== "ALL" && item.item_type !== typeFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      (item.oem_code ?? "").toLowerCase().includes(q) ||
      (item.shelf_location ?? "").toLowerCase().includes(q) ||
      (item.vehicle_fitment ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <section aria-label="Inventario Automotriz y Kardex Inmutable" className="pm-card">
      <div className="pm-card__header">
        <div>
          <h2 className="pm-card__title">Inventario Automotriz &amp; Kardex Inmutable</h2>
          <p className="pm-card__subtitle">
            Saldos auditables por almacén (Físico, Reservado en OT y Disponible para POS)
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.45rem" }}>
          <button
            type="button"
            className={`pm-btn pm-btn--sm ${subTab === "stock" ? "pm-btn--primary" : "pm-btn--ghost"}`}
            onClick={() => setSubTab("stock")}
          >
            Saldos de Stock ({catalog.length})
          </button>
          <button
            type="button"
            className={`pm-btn pm-btn--sm ${subTab === "kardex" ? "pm-btn--primary" : "pm-btn--ghost"}`}
            onClick={() => setSubTab("kardex")}
          >
            Kardex Ledger ({kardex.length})
          </button>
        </div>
      </div>

      {subTab === "stock" ? (
        <>
          <div
            style={{
              display: "flex",
              gap: "0.65rem",
              flexWrap: "wrap",
              marginBottom: "1rem",
            }}
          >
            <input
              type="search"
              className="pm-input"
              style={{ flex: 1, minWidth: "240px" }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar por SKU, código OEM, aplicación vehicular (Hilux 2KD, Navara) o anaquel..."
            />
            <select
              className="pm-select"
              style={{ width: "auto", minWidth: "190px" }}
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as "ALL" | "PART" | "LUBRICANT_BULK" | "SERVICE")
              }
            >
              <option value="ALL">Todos los tipos</option>
              <option value="PART">Repuestos (PART)</option>
              <option value="LUBRICANT_BULK">Lubricantes a Granel</option>
              <option value="SERVICE">Servicios de Taller</option>
            </select>
          </div>

          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>SKU / OEM</th>
                  <th>Descripción &amp; Aplicación</th>
                  <th>Anaquel</th>
                  <th>Flujo Taller</th>
                  <th>IGV</th>
                  <th>Físico</th>
                  <th>Reservado</th>
                  <th>Disponible</th>
                  <th>Precio</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const avail = Number(item.available_qty);
                  const badgeClass =
                    avail <= 0
                      ? "pm-badge--error"
                      : avail <= 3
                        ? "pm-badge--warn"
                        : "pm-badge--ok";

                  return (
                    <tr key={item.catalog_item_id}>
                      <td>
                        <strong className="tabular-nums">{item.sku}</strong>
                        {item.oem_code && (
                          <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                            OEM: {item.oem_code}
                          </div>
                        )}
                      </td>
                      <td>
                        <strong>{item.name}</strong>
                        {item.vehicle_fitment && (
                          <div style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>
                            {item.vehicle_fitment}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--neutral">
                          {item.shelf_location ?? "—"}
                        </span>
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--brand">
                          {item.workshop_dispatch_mode === "IMMEDIATE_VOUCHER"
                            ? "Vale Inmediato"
                            : "Reserva en OT"}
                        </span>
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--neutral">
                          {item.default_tax_affectation === "20" ? "Amazonía 20" : "Gravado 10"}
                        </span>
                      </td>
                      <td className="tabular-nums">{Number(item.physical_qty).toFixed(1)}</td>
                      <td className="tabular-nums">{Number(item.reserved_qty).toFixed(1)}</td>
                      <td>
                        <span className={`pm-badge tabular-nums ${badgeClass}`}>
                          {item.item_type === "SERVICE" ? "∞" : avail.toFixed(1)}
                        </span>
                      </td>
                      <td className="tabular-nums" style={{ fontWeight: 700 }}>
                        S/ {Number(item.sale_price).toFixed(2)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="pm-btn pm-btn--ghost pm-btn--sm"
                          disabled={item.item_type !== "SERVICE" && avail <= 0}
                          onClick={() => onAddToPos(item)}
                        >
                          + POS
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="pm-table-wrap">
          <table className="pm-table">
            <thead>
              <tr>
                <th>Fecha / Hora</th>
                <th>Tipo Movimiento</th>
                <th>Ítem</th>
                <th>Delta</th>
                <th>Saldo Ant. → Nuevo</th>
                <th>Referencia</th>
                <th>Usuario</th>
              </tr>
            </thead>
            <tbody>
              {kardex.map((entry) => (
                <tr key={entry.id}>
                  <td className="tabular-nums">{entry.createdAt}</td>
                  <td>
                    <span
                      className={`pm-badge ${
                        entry.movementType === "PURCHASE_IN"
                          ? "pm-badge--ok"
                          : entry.movementType === "WORKSHOP_RESERVE"
                            ? "pm-badge--warn"
                            : "pm-badge--brand"
                      }`}
                    >
                      {entry.movementType}
                    </span>
                  </td>
                  <td>
                    <strong>{entry.itemName}</strong>
                    <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                      {entry.sku}
                    </div>
                  </td>
                  <td className="tabular-nums" style={{ fontWeight: 700 }}>
                    {entry.qtyDelta}
                  </td>
                  <td className="tabular-nums">
                    {entry.balanceBefore} → <strong>{entry.balanceAfter}</strong>
                  </td>
                  <td>{entry.reference}</td>
                  <td>{entry.actor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
