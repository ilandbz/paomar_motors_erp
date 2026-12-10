import { useEffect, useState } from "react";
import { OmniboxItem, searchOmnibox } from "../api/client";

interface OmniboxProps {
  branchId: string;
  warehouseId: string;
  open: boolean;
  onClose: () => void;
}

export function Omnibox({ branchId, warehouseId, open, onClose }: OmniboxProps) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<OmniboxItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setItems([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchOmnibox(branchId, warehouseId, query, controller.signal);
        setItems(results);
      } catch {
        if (!controller.signal.aborted) {
          setItems([]);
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
  }, [branchId, warehouseId, open, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Buscador global de inventario"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(11, 19, 32, 0.65)",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        paddingTop: "10vh",
        zIndex: 50,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(680px, 92vw)",
          background: "var(--pm-surface)",
          border: "1px solid var(--pm-border)",
          borderRadius: "10px",
          padding: "1rem",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por SKU, OEM, aplicación vehicular (ej. Hilux 2KD), viscosidad (15W40) o anaquel..."
          style={{
            width: "100%",
            padding: "0.75rem",
            borderRadius: "6px",
            border: "1px solid var(--pm-border)",
            background: "var(--pm-bg)",
            color: "var(--pm-text)",
            boxSizing: "border-box",
          }}
        />
        <div style={{ marginTop: "0.75rem", maxHeight: "340px", overflowY: "auto" }}>
          {loading && <p style={{ color: "var(--pm-steel-600)" }}>Buscando...</p>}
          {!loading && query.trim().length >= 2 && items.length === 0 && (
            <p style={{ color: "var(--pm-steel-600)" }}>Sin resultados.</p>
          )}
          {items.map((item) => {
            const avail = Number(item.available_qty);
            const badgeColor =
              avail <= 0
                ? "var(--pm-status-error)"
                : avail <= 3
                  ? "var(--pm-status-warn)"
                  : "var(--pm-status-ok)";

            return (
              <div
                key={item.catalog_item_id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.6rem 0.5rem",
                  borderBottom: "1px solid var(--pm-border)",
                }}
              >
                <div>
                  <strong>{item.name}</strong>
                  <div style={{ fontSize: "0.85rem", color: "var(--pm-steel-600)" }}>
                    SKU: {item.sku} {item.oem_code ? `| OEM: ${item.oem_code}` : ""}{" "}
                    {item.shelf_location ? `| Anaquel: ${item.shelf_location}` : ""}
                  </div>
                </div>
                <div style={{ textAlign: "right", fontSize: "0.85rem" }}>
                  <span style={{ color: badgeColor, fontWeight: 600 }}>
                    Disp: {item.available_qty}
                  </span>
                  <div style={{ color: "var(--pm-steel-600)" }}>
                    Reserv: {item.reserved_qty} | S/ {item.sale_price}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
