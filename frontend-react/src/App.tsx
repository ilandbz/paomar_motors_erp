import { useEffect, useState } from "react";
import { Omnibox } from "./components/Omnibox";
import { PosCheckout } from "./components/PosCheckout";
import { WorkshopKanban } from "./components/WorkshopKanban";

const DEFAULT_BRANCH_ID = "01940000-0000-7000-8000-000000000001";
const DEFAULT_WAREHOUSE_ID = "01940000-0000-7000-8000-000000000002";

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [tab, setTab] = useState<"pos" | "workshop">("pos");
  const [omniboxOpen, setOmniboxOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOmniboxOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOmniboxOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  };

  return (
    <main style={{ padding: "1.5rem", maxWidth: "1200px", margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
        <div>
          <h1 style={{ color: "var(--pm-primary-action)", margin: 0, fontSize: "1.4rem" }}>
            Paomar Motor&apos;s E.I.R.L.
          </h1>
          <span style={{ fontSize: "0.85rem", color: "var(--pm-steel-600)" }}>
            Sede Principal — Almacén Central
          </span>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => setTab("pos")}
            style={{
              background: tab === "pos" ? "var(--pm-primary-action)" : "var(--pm-surface)",
              color: tab === "pos" ? "#ffffff" : "var(--pm-text)",
              border: "1px solid var(--pm-border)",
              borderRadius: "6px",
              padding: "0.5rem 0.9rem",
              cursor: "pointer",
            }}
          >
            Mostrador POS
          </button>
          <button
            type="button"
            onClick={() => setTab("workshop")}
            style={{
              background: tab === "workshop" ? "var(--pm-primary-action)" : "var(--pm-surface)",
              color: tab === "workshop" ? "#ffffff" : "var(--pm-text)",
              border: "1px solid var(--pm-border)",
              borderRadius: "6px",
              padding: "0.5rem 0.9rem",
              cursor: "pointer",
            }}
          >
            Taller Kanban
          </button>
          <button
            type="button"
            onClick={() => setOmniboxOpen(true)}
            style={{
              background: "var(--pm-primary-action)",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              padding: "0.5rem 0.9rem",
              cursor: "pointer",
            }}
          >
            Buscar (Ctrl + K)
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            style={{
              background: "var(--pm-primary-dark)",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              padding: "0.5rem 0.9rem",
              cursor: "pointer",
            }}
          >
            {theme === "light" ? "Modo Taller" : "Modo Mostrador"}
          </button>
        </div>
      </header>

      {tab === "pos" ? (
        <PosCheckout branchId={DEFAULT_BRANCH_ID} warehouseId={DEFAULT_WAREHOUSE_ID} />
      ) : (
        <WorkshopKanban branchId={DEFAULT_BRANCH_ID} />
      )}

      <Omnibox
        branchId={DEFAULT_BRANCH_ID}
        warehouseId={DEFAULT_WAREHOUSE_ID}
        open={omniboxOpen}
        onClose={() => setOmniboxOpen(false)}
      />
    </main>
  );
}
