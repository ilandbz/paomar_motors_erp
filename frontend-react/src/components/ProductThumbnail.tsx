import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { OmniboxItem } from "../api/client";

export function formatUnitLabel(unit?: string): string {
  switch (unit) {
    case "NIU":
      return "Und";
    case "GLL":
      return "GLL";
    case "LTR":
      return "Lt";
    case "KIT":
      return "Kit";
    case "JGO":
      return "Jgo";
    case "ZZ":
      return "Srv";
    default:
      return unit || "Und";
  }
}

interface ProductThumbnailProps {
  item: Pick<OmniboxItem, "name" | "item_type" | "image_url"> &
    Partial<Pick<OmniboxItem, "sku" | "brand" | "size_spec" | "color" | "sale_price" | "unit_of_measure">>;
  size?: number;
  zoomable?: boolean;
}

export function ProductThumbnail({ item, size = 40, zoomable = true }: ProductThumbnailProps) {
  const [imgError, setImgError] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomOpen]);

  if (item.image_url && !imgError) {
    return (
      <>
        <button
          type="button"
          onClick={(e) => {
            if (!zoomable) return;
            e.stopPropagation();
            setZoomOpen(true);
          }}
          title={zoomable ? "Clic para ampliar imagen" : item.name}
          style={{
            padding: 0,
            border: "1px solid var(--pm-border)",
            borderRadius: "8px",
            overflow: "hidden",
            width: size,
            height: size,
            flexShrink: 0,
            background: "var(--pm-surface-alt)",
            cursor: zoomable ? "zoom-in" : "default",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img
            src={item.image_url}
            alt={item.name}
            onError={() => setImgError(true)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        </button>

        {zoomOpen &&
          createPortal(
            <div
              className="pm-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Vista ampliada de ${item.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setZoomOpen(false);
              }}
            >
              <div
                className="pm-modal"
                style={{ maxWidth: "520px", textAlign: "center" }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="pm-card__header" style={{ textAlign: "left" }}>
                  <div>
                    <h3 className="pm-card__title" style={{ margin: 0 }}>
                      {item.name}
                    </h3>
                    <p className="pm-card__subtitle" style={{ marginTop: "0.2rem" }}>
                      {item.sku ? `${item.sku} · ` : ""}
                      {item.brand || "Sin marca"}
                      {item.size_spec ? ` · ${item.size_spec}` : ""}
                      {item.color ? ` · ${item.color}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost pm-btn--sm"
                    onClick={() => setZoomOpen(false)}
                  >
                    Cerrar
                  </button>
                </div>

                <div
                  style={{
                    background: "var(--pm-surface-alt)",
                    borderRadius: "10px",
                    border: "1px solid var(--pm-border)",
                    padding: "0.75rem",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <img
                    src={item.image_url}
                    alt={item.name}
                    style={{
                      maxWidth: "100%",
                      maxHeight: "62vh",
                      borderRadius: "8px",
                      objectFit: "contain",
                    }}
                  />
                </div>

                {item.sale_price && (
                  <div
                    style={{
                      marginTop: "0.75rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.9rem",
                    }}
                  >
                    <span style={{ color: "var(--pm-text-muted)" }}>Precio de venta</span>
                    <strong className="tabular-nums" style={{ fontSize: "1.05rem" }}>
                      S/ {Number(item.sale_price).toFixed(2)} / {formatUnitLabel(item.unit_of_measure)}
                    </strong>
                  </div>
                )}
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  const bg =
    item.item_type === "LUBRICANT_BULK"
      ? "rgba(245, 158, 11, 0.14)"
      : item.item_type === "SERVICE"
        ? "rgba(16, 185, 129, 0.14)"
        : "rgba(29, 95, 167, 0.14)";
  const color =
    item.item_type === "LUBRICANT_BULK"
      ? "#d97706"
      : item.item_type === "SERVICE"
        ? "#059669"
        : "#1d5fa7";

  return (
    <div
      title={
        item.item_type === "LUBRICANT_BULK"
          ? "Lubricante"
          : item.item_type === "SERVICE"
            ? "Servicio de Taller"
            : "Repuesto Automotriz"
      }
      style={{
        width: size,
        height: size,
        borderRadius: "8px",
        background: bg,
        color,
        border: "1px solid var(--pm-border-subtle)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {item.item_type === "LUBRICANT_BULK" ? (
        <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
        </svg>
      ) : item.item_type === "SERVICE" ? (
        <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      ) : (
        <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      )}
    </div>
  );
}
