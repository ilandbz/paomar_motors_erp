import { useState } from "react";
import { CUSTOMER_TIER_CONFIG, CustomerProfile } from "../data/demoData";

interface CustomerSearchSelectProps {
  customers: CustomerProfile[];
  selectedCustomerId: string | null;
  onSelect: (customer: CustomerProfile | null) => void;
  label?: string;
  placeholder?: string;
  emptyOptionLabel?: string;
}

export function CustomerSearchSelect({
  customers,
  selectedCustomerId,
  onSelect,
  label = "Buscar Cliente (Nombre, DNI, RUC, Teléfono o Placa)",
  placeholder = "Escribe para buscar cliente registrado...",
  emptyOptionLabel = "Cliente eventual / manual (sin descuento)",
}: CustomerSearchSelectProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const selected = customers.find((c) => c.id === selectedCustomerId) ?? null;

  const filtered = customers.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.docNumber.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.vehicles.some((v) => v.plate.toLowerCase().includes(q))
    );
  });

  const displayValue = open
    ? query
    : selected
      ? `${selected.name} (${selected.docType} ${selected.docNumber})`
      : "";

  return (
    <div style={{ position: "relative" }}>
      {label && <label className="pm-label">{label}</label>}
      <div style={{ display: "flex", gap: "0.35rem" }}>
        <input
          type="text"
          className="pm-input"
          placeholder={placeholder}
          value={displayValue}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && filtered.length > 0) {
              e.preventDefault();
              onSelect(filtered[0]);
              setQuery("");
              setOpen(false);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          onBlur={() => setTimeout(() => setOpen(false), 160)}
          style={{ flex: 1 }}
        />
        {selected && (
          <button
            type="button"
            className="pm-btn pm-btn--ghost pm-btn--sm"
            title="Quitar cliente seleccionado"
            onClick={() => {
              onSelect(null);
              setQuery("");
            }}
          >
            ✕
          </button>
        )}
      </div>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 35,
            marginTop: "0.25rem",
            maxHeight: "220px",
            overflowY: "auto",
            background: "var(--pm-surface)",
            border: "1px solid var(--pm-border)",
            borderRadius: "9px",
            boxShadow: "0 12px 28px rgba(0, 0, 0, 0.22)",
          }}
        >
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(null);
              setQuery("");
              setOpen(false);
            }}
            style={{
              width: "100%",
              textAlign: "left",
              padding: "0.5rem 0.75rem",
              border: "none",
              borderBottom: "1px solid var(--pm-border-subtle)",
              background: !selected ? "var(--pm-surface-alt)" : "transparent",
              color: "var(--pm-text-muted)",
              cursor: "pointer",
              fontSize: "0.8rem",
            }}
          >
            {emptyOptionLabel}
          </button>

          {filtered.length === 0 ? (
            <div
              style={{
                padding: "0.7rem",
                fontSize: "0.8rem",
                color: "var(--pm-text-muted)",
                textAlign: "center",
              }}
            >
              No se encontraron clientes para &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((c) => {
              const isSelected = c.id === selectedCustomerId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect(c);
                    setQuery("");
                    setOpen(false);
                  }}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "0.55rem 0.75rem",
                    border: "none",
                    borderBottom: "1px solid var(--pm-border-subtle)",
                    background: isSelected ? "var(--pm-surface-alt)" : "transparent",
                    color: "var(--pm-text)",
                    cursor: "pointer",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.83rem" }}>{c.name}</div>
                    <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)" }}>
                      {c.docType} {c.docNumber} · Tel: {c.phone}
                      {c.vehicles.length > 0
                        ? ` · Placas: ${c.vehicles.map((v) => v.plate).join(", ")}`
                        : ""}
                    </div>
                  </div>
                  {c.discountPercent > 0 && (
                    <span className={`pm-badge ${CUSTOMER_TIER_CONFIG[c.tier].badgeClass}`}>
                      {c.discountPercent}% desc.
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
