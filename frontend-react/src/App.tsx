import { ReactNode, useCallback, useEffect, useState } from "react";
import { AuthUser, fetchCurrentSession, logoutSession, OmniboxItem } from "./api/client";
import { DashboardOverview } from "./components/DashboardOverview";
import {
  IconBoxes,
  IconDashboard,
  IconLogout,
  IconMenu,
  IconMoon,
  IconPos,
  IconReceipt,
  IconSearch,
  IconSun,
  IconWrench,
} from "./components/Icons";
import { InventoryKardex } from "./components/InventoryKardex";
import { InvoicesView } from "./components/InvoicesView";
import { LoginScreen } from "./components/LoginScreen";
import { Omnibox } from "./components/Omnibox";
import { PosCheckout, PosLine } from "./components/PosCheckout";
import { SplashScreen } from "./components/SplashScreen";
import { WorkshopKanban } from "./components/WorkshopKanban";
import {
  INITIAL_CATALOG,
  INITIAL_INVOICES,
  INITIAL_KARDEX,
  INITIAL_WORK_ORDERS,
  KanbanColumnId,
  KardexEntry,
  SunatDocument,
  WorkOrderCard,
} from "./data/demoData";

type ActiveTab = "dashboard" | "pos" | "workshop" | "inventory" | "invoices";

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [tab, setTab] = useState<ActiveTab>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [omniboxOpen, setOmniboxOpen] = useState(false);

  // Estado compartido entre módulos (Mostrador POS, Inventario/Kardex, Taller OT y SUNAT)
  const [catalog, setCatalog] = useState<OmniboxItem[]>(INITIAL_CATALOG);
  const [posLines, setPosLines] = useState<PosLine[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrderCard[]>(INITIAL_WORK_ORDERS);
  const [kardex, setKardex] = useState<KardexEntry[]>(INITIAL_KARDEX);
  const [invoices, setInvoices] = useState<SunatDocument[]>(INITIAL_INVOICES);

  useEffect(() => {
    let active = true;
    fetchCurrentSession().then((sessionUser) => {
      if (active && sessionUser) {
        setUser(sessionUser);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (user) {
          setOmniboxOpen((prev) => !prev);
        }
      } else if (e.key === "Escape") {
        setOmniboxOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [user]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  };

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleLogout = async () => {
    await logoutSession();
    setUser(null);
    setOmniboxOpen(false);
  };

  const handleAddToPos = (item: OmniboxItem) => {
    setPosLines((prev) => {
      const existing = prev.find((l) => l.item.catalog_item_id === item.catalog_item_id);
      if (existing) {
        return prev.map((l) =>
          l.item.catalog_item_id === item.catalog_item_id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, { item, qty: 1, taxAffectation: item.default_tax_affectation }];
    });
    setTab("pos");
  };

  const handleSaleRecorded = (doc: SunatDocument, soldLines: PosLine[]) => {
    setInvoices((prev) => [doc, ...prev]);

    const newKardexEntries: KardexEntry[] = [];
    setCatalog((prevCatalog) =>
      prevCatalog.map((item) => {
        const sold = soldLines.find((l) => l.item.catalog_item_id === item.catalog_item_id);
        if (!sold || item.item_type === "SERVICE") return item;

        const beforePhysical = Number(item.physical_qty);
        const afterPhysical = Math.max(0, beforePhysical - sold.qty);
        const reserved = Number(item.reserved_qty);
        const afterAvailable = Math.max(0, afterPhysical - reserved);

        newKardexEntries.push({
          id: `kdx-${Date.now()}-${item.sku}`,
          createdAt: "Ahora",
          sku: item.sku,
          itemName: item.name,
          movementType: "POS_SALE_OUT",
          qtyDelta: `-${sold.qty.toFixed(3)}`,
          balanceBefore: beforePhysical.toFixed(3),
          balanceAfter: afterPhysical.toFixed(3),
          reference: doc.seriesNumber,
          actor: user?.username ?? "pos",
        });

        return {
          ...item,
          physical_qty: afterPhysical.toFixed(3),
          available_qty: afterAvailable.toFixed(3),
        };
      })
    );

    if (newKardexEntries.length > 0) {
      setKardex((prev) => [...newKardexEntries, ...prev]);
    }
  };

  const handleCreateOrder = (order: WorkOrderCard) => {
    setWorkOrders((prev) => [order, ...prev]);
  };

  const handleMoveOrder = (orderId: string, nextStatus: KanbanColumnId) => {
    setWorkOrders((prev) =>
      prev.map((order) => (order.id === orderId ? { ...order, status: nextStatus } : order))
    );
  };

  const navigateTo = (nextTab: ActiveTab) => {
    setTab(nextTab);
    setMobileMenuOpen(false);
  };

  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  if (!user) {
    return (
      <LoginScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={(authUser) => {
          setUser(authUser);
          setTab("dashboard");
        }}
      />
    );
  }

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: ReactNode;
    badge?: number;
  }> = [
    { id: "dashboard", label: "Panel General", icon: <IconDashboard size={18} /> },
    {
      id: "pos",
      label: "Mostrador POS",
      icon: <IconPos size={18} />,
      badge: posLines.length > 0 ? posLines.length : undefined,
    },
    {
      id: "workshop",
      label: "Taller Kanban",
      icon: <IconWrench size={18} />,
      badge: workOrders.length,
    },
    { id: "inventory", label: "Inventario & Kardex", icon: <IconBoxes size={18} /> },
    {
      id: "invoices",
      label: "Comprobantes SUNAT",
      icon: <IconReceipt size={18} />,
      badge: invoices.length,
    },
  ];

  const pageTitles: Record<ActiveTab, string> = {
    dashboard: "Panel Operativo",
    pos: "Mostrador POS & Facturación",
    workshop: "Tablero de Taller (OT)",
    inventory: "Inventario & Kardex Inmutable",
    invoices: "Comprobantes Electrónicos SUNAT",
  };

  return (
    <div className={`pm-shell ${sidebarCollapsed ? "pm-shell--collapsed" : ""}`}>
      <aside
        className={`pm-sidebar ${mobileMenuOpen ? "pm-sidebar--mobile-open" : ""}`}
        aria-label="Navegación principal"
      >
        <div className="pm-sidebar__brand">
          <img
            src="/brand/logo.webp"
            alt="Emblema Paomar Motor's PM"
            className="pm-sidebar__logo"
          />
          {!sidebarCollapsed && (
            <div className="pm-sidebar__brand-text">
              <strong>Paomar Motor&apos;s</strong>
              <span>E.I.R.L. · ERP Automotriz</span>
            </div>
          )}
        </div>

        <nav className="pm-sidebar__nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`pm-nav-btn ${tab === item.id ? "pm-nav-btn--active" : ""}`}
              onClick={() => navigateTo(item.id)}
              title={item.label}
            >
              {item.icon}
              {!sidebarCollapsed && <span>{item.label}</span>}
              {!sidebarCollapsed && item.badge !== undefined && (
                <span className="pm-nav-btn__badge tabular-nums">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="pm-sidebar__footer">
          <div className="pm-user-pill">
            <div className="pm-user-pill__avatar">
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            {!sidebarCollapsed && (
              <div className="pm-user-pill__info">
                <strong>{user.full_name}</strong>
                <span>{user.role_code}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="pm-nav-btn"
            onClick={handleLogout}
            title="Cerrar sesión"
          >
            <IconLogout size={18} />
            {!sidebarCollapsed && <span>Cerrar Sesión</span>}
          </button>
        </div>
      </aside>

      <div className="pm-main-col">
        <header className="pm-topbar">
          <div className="pm-topbar__left">
            <button
              type="button"
              className="pm-btn pm-btn--ghost pm-btn--icon"
              onClick={() => {
                if (window.innerWidth <= 900) {
                  setMobileMenuOpen((prev) => !prev);
                } else {
                  setSidebarCollapsed((prev) => !prev);
                }
              }}
              title="Alternar barra lateral"
            >
              <IconMenu size={18} />
            </button>

            <div>
              <strong style={{ fontSize: "1rem", display: "block", lineHeight: 1.15 }}>
                {pageTitles[tab]}
              </strong>
              <span style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                {user.branch_name} · {user.warehouse_name}
              </span>
            </div>
          </div>

          <div className="pm-topbar__right">
            <button
              type="button"
              className="pm-omnibox-trigger"
              onClick={() => setOmniboxOpen(true)}
            >
              <IconSearch size={16} />
              <span>Buscar SKU, OEM, Hilux 2KD, 15W40...</span>
              <kbd className="pm-kbd">Ctrl + K</kbd>
            </button>

            <span
              className={`pm-badge ${user.mode === "api" ? "pm-badge--ok" : "pm-badge--brand"}`}
              title={
                user.mode === "api"
                  ? "Sesión autenticada con API Rust (HttpOnly Cookie)"
                  : "Vista previa interactiva en memoria (sin backend activo)"
              }
            >
              {user.mode === "api" ? "● API Rust" : "● Modo Vista Previa"}
            </span>

            <button
              type="button"
              className="pm-btn pm-btn--dark pm-btn--sm"
              onClick={toggleTheme}
            >
              {theme === "light" ? (
                <>
                  <IconMoon size={15} /> Modo Taller
                </>
              ) : (
                <>
                  <IconSun size={15} /> Modo Mostrador
                </>
              )}
            </button>
          </div>
        </header>

        <main className="pm-content">
          {tab === "dashboard" && (
            <DashboardOverview
              catalog={catalog}
              workOrders={workOrders}
              invoices={invoices}
              onNavigate={navigateTo}
            />
          )}

          {tab === "pos" && (
            <PosCheckout
              branchId={user.branch_id}
              warehouseId={user.warehouse_id}
              catalog={catalog}
              lines={posLines}
              onChangeLines={setPosLines}
              onSaleRecorded={handleSaleRecorded}
            />
          )}

          {tab === "workshop" && (
            <WorkshopKanban
              branchId={user.branch_id}
              orders={workOrders}
              onCreateOrder={handleCreateOrder}
              onMoveOrder={handleMoveOrder}
            />
          )}

          {tab === "inventory" && (
            <InventoryKardex
              catalog={catalog}
              kardex={kardex}
              onAddToPos={handleAddToPos}
            />
          )}

          {tab === "invoices" && <InvoicesView invoices={invoices} />}
        </main>
      </div>

      <Omnibox
        branchId={user.branch_id}
        warehouseId={user.warehouse_id}
        localCatalog={catalog}
        open={omniboxOpen}
        onClose={() => setOmniboxOpen(false)}
        onSelectForPos={handleAddToPos}
      />
    </div>
  );
}
