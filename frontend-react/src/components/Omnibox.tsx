import { useEffect, useState } from "react";
import { OmniboxItem, searchOmnibox } from "../api/client";
import { IconSearch } from "./Icons";

interface OmniboxProps {
  branchId: string;
  warehouseId: string;
  localCatalog: OmniboxItem[];
  open: boolean;
  onClose: () => void;
  onSelectForPos: (item: OmniboxItem) => void;
}

export function Omnibox({
  branchId,
  warehouseId,
  localCatalog,
  open,
  onClose,
  onSelectForPos,
}: OmniboxProps) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<OmniboxItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const clean = query.trim();
    if (clean.length < 2) {
      setItems(localCatalog.slice(0, 6));
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchOmnibox(branchId, warehouseId, clean, controller.signal);
        setItems(results);
      } catch {
        if (!controller.signal.aborted) {
          const q = clean.toLowerCase();
          setItems(
            localCatalog.filter(
              (item) =>
                item.name.toLowerCase().includes(q) ||
                item.sku.toLowerCase().includes(q) ||
                (item.oem_code ?? "").toLowerCase().includes(q) ||
                (item.shelf_location ?? "").toLowerCase().includes(q) ||
                (item.vehicle_fitment ?? "").toLowerCase().includes(q)
            )
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [branchId, warehouseId, localCatalog, open, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Buscador global de inventario"
      className="pm-modal-backdrop"
      onClick={onClose}
    >
      <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", marginBottom: "0.85rem" }}>
          <IconSearch size={18} />
          <input
            autoFocus
            type="search"
            className="pm-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar SKU, OEM (15600-41010), aplicación (Hilux 2KD, Navara YD25), viscosidad (15W40) o anaquel..."
          />
          <button type="button" className="pm-btn pm-btn--ghost pm-btn--sm" onClick={onClose}>
            ESC
          </button>
        </div>

        <div style={{ maxHeight: "380px", overflowY: "auto" }}>
          {loading && <p style={{ color: "var(--pm-text-muted)" }}>Buscando en inventario...</p>}
          {!loading && items.length === 0 && (
            <p style={{ color: "var(--pm-text-muted)" }}>
              Sin coincidencias para &ldquo;{query}&rdquo;.
            </p>
          )}
          {items.map((item) => {
            const avail = Number(item.available_qty);
            const badgeClass =
              avail <= 0 ? "pm-badge--error" : avail <= 3 ? "pm-badge--warn" : "pm-badge--ok";

            return (
              <div
                key={item.catalog_item_id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.75rem",
                  padding: "0.7rem 0.6rem",
                  borderBottom: "1px solid var(--pm-border-subtle)",
                }}
              >
                <div>
                  <strong style={{ fontSize: "0.9rem" }}>{item.name}</strong>
                  <div style={{ fontSize: "0.78rem", color: "var(--pm-text-muted)" }}>
                    SKU: {item.sku} {item.oem_code ? `· OEM: ${item.oem_code}` : ""}{" "}
                    {item.shelf_location ? `· Anaquel: ${item.shelf_location}` : ""}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                  <div style={{ textAlign: "right", fontSize: "0.78rem" }}>
                    <span className={`pm-badge tabular-nums ${badgeClass}`}>
                      Disp: {item.item_type === "SERVICE" ? "∞" : avail.toFixed(0)}
                    </span>
                    <div className="tabular-nums" style={{ color: "var(--pm-text-muted)", marginTop: "0.2rem" }}>
                      Res: {Number(item.reserved_qty).toFixed(0)} · S/ {Number(item.sale_price).toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="pm-btn pm-btn--primary pm-btn--sm"
                    disabled={item.item_type !== "SERVICE" && avail <= 0}
                    onClick={() => {
                      onSelectForPos(item);
                      onClose();
                    }}
                  >
                    + POS
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
