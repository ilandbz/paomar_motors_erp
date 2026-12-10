import { useEffect, useState } from "react";

type KanbanColumnId =
  | "RECEPTION"
  | "DIAGNOSIS"
  | "WAITING_PARTS"
  | "IN_REPAIR"
  | "READY_FOR_DELIVERY";

interface KanbanCard {
  id: string;
  orderNumber: string;
  plate: string;
  vehicle: string;
  status: KanbanColumnId;
}

const COLUMNS: { id: KanbanColumnId; label: string }[] = [
  { id: "RECEPTION", label: "Recepción" },
  { id: "DIAGNOSIS", label: "Diagnóstico" },
  { id: "WAITING_PARTS", label: "Esperando Repuestos" },
  { id: "IN_REPAIR", label: "En Reparación" },
  { id: "READY_FOR_DELIVERY", label: "Listo para Entrega" },
];

export function WorkshopKanban({ branchId }: { branchId: string }) {
  const [connected, setConnected] = useState(false);
  const [cards] = useState<KanbanCard[]>([]);

  useEffect(() => {
    const wsBase = import.meta.env.VITE_WS_BASE_URL ?? "/ws";
    const source = new EventSource(`${wsBase}/events?branch_id=${encodeURIComponent(branchId)}`);
    source.addEventListener("connected", () => setConnected(true));
    source.onerror = () => setConnected(false);
    return () => source.close();
  }, [branchId]);

  return (
    <section aria-label="Tablero Kanban de Taller" style={{ marginTop: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ margin: "0 0 0.75rem 0", fontSize: "1.1rem" }}>Tablero de Taller (OT)</h2>
        <span
          style={{
            fontSize: "0.8rem",
            color: connected ? "var(--pm-status-ok)" : "var(--pm-steel-600)",
          }}
        >
          {connected ? "● Tiempo real conectado" : "○ Esperando eventos SSE"}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "0.75rem",
        }}
      >
        {COLUMNS.map((col) => (
          <div
            key={col.id}
            style={{
              background: "var(--pm-surface)",
              border: "1px solid var(--pm-border)",
              borderRadius: "8px",
              padding: "0.75rem",
              minHeight: "180px",
            }}
          >
            <h3 style={{ margin: "0 0 0.5rem 0", fontSize: "0.9rem", color: "var(--pm-primary-action)" }}>
              {col.label}
            </h3>
            {cards
              .filter((c) => c.status === col.id)
              .map((card) => (
                <article
                  key={card.id}
                  style={{
                    padding: "0.5rem",
                    border: "1px solid var(--pm-border)",
                    borderRadius: "6px",
                    marginBottom: "0.5rem",
                  }}
                >
                  <strong>{card.plate}</strong> — {card.orderNumber}
                  <div style={{ fontSize: "0.8rem", color: "var(--pm-steel-600)" }}>
                    {card.vehicle}
                  </div>
                </article>
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}
