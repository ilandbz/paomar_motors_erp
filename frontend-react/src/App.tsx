import { ReactNode, useCallback, useEffect, useState } from "react";
import {
  AuthUser,
  fetchCurrentSession,
  logoutSession,
  ManagedUser,
  OmniboxItem,
  UserAuditEvent,
} from "./api/client";
import { CashRegisterView } from "./components/CashRegisterView";
import { ChangePasswordModal } from "./components/ChangePasswordModal";
import { CustomersView } from "./components/CustomersView";
import { DashboardOverview } from "./components/DashboardOverview";
import {
  IconBoxes,
  IconDashboard,
  IconKey,
  IconLogout,
  IconMenu,
  IconMoon,
  IconPos,
  IconReceipt,
  IconSearch,
  IconSun,
  IconUsers,
  IconWallet,
  IconWrench,
} from "./components/Icons";
import { InventoryKardex, ManualMovementType } from "./components/InventoryKardex";
import { InvoicesView } from "./components/InvoicesView";
import { LoginScreen } from "./components/LoginScreen";
import { Omnibox } from "./components/Omnibox";
import { PosCheckout, PosLine } from "./components/PosCheckout";
import { SplashScreen } from "./components/SplashScreen";
import { UsersManagement } from "./components/UsersManagement";
import { WorkshopKanban } from "./components/WorkshopKanban";
import {
  CashMovement,
  CashSession,
  CustomerProfile,
  INITIAL_CASH_SESSIONS,
  INITIAL_CATALOG,
  INITIAL_CUSTOMERS,
  INITIAL_INVOICES,
  INITIAL_KARDEX,
  INITIAL_USER_AUDIT,
  INITIAL_USERS,
  INITIAL_WORK_ORDERS,
  KanbanColumnId,
  KardexEntry,
  SunatDocument,
  WorkOrderCard,
} from "./data/demoData";

type ActiveTab =
  | "dashboard"
  | "pos"
  | "customers"
  | "cash"
  | "workshop"
  | "inventory"
  | "invoices"
  | "users";

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [tab, setTab] = useState<ActiveTab>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [omniboxOpen, setOmniboxOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  // Estado compartido entre módulos (Mostrador POS, Inventario/Kardex, Taller OT, SUNAT y Usuarios)
  const [catalog, setCatalog] = useState<OmniboxItem[]>(INITIAL_CATALOG);
  const [customers, setCustomers] = useState<CustomerProfile[]>(INITIAL_CUSTOMERS);
  const [selectedPosCustomerId, setSelectedPosCustomerId] = useState<string | null>(null);
  const [posLines, setPosLines] = useState<PosLine[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrderCard[]>(INITIAL_WORK_ORDERS);
  const [kardex, setKardex] = useState<KardexEntry[]>(INITIAL_KARDEX);
  const [invoices, setInvoices] = useState<SunatDocument[]>(INITIAL_INVOICES);
  const [cashSessions, setCashSessions] = useState<CashSession[]>(INITIAL_CASH_SESSIONS);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>(INITIAL_USERS);
  const [userAuditEvents, setUserAuditEvents] = useState<UserAuditEvent[]>(INITIAL_USER_AUDIT);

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
    setChangePasswordOpen(false);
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

  const handleSaleRecorded = (
    doc: SunatDocument,
    soldLines: PosLine[],
    customerId: string | null
  ) => {
    setInvoices((prev) => [doc, ...prev]);

    if (customerId) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customerId
            ? {
                ...c,
                purchasesCount: c.purchasesCount + 1,
                totalSpent: Number((c.totalSpent + doc.total).toFixed(2)),
                lastVisit: "Ahora",
              }
            : c
        )
      );
    }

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

    // Registrar el cobro automáticamente en el turno de caja abierto
    setCashSessions((prev) =>
      prev.map((sess) => {
        if (sess.status !== "OPEN") return sess;
        const saleMovement: CashMovement = {
          id: `cm-${Date.now()}`,
          createdAt: "Ahora",
          movementType: "SALE_IN",
          paymentMethod: doc.paymentMethod ?? "CASH",
          direction: "IN",
          amount: doc.total,
          reference: doc.seriesNumber,
          notes: doc.customerName,
          actor: user?.username ?? "pos",
        };
        return {
          ...sess,
          movements: [saleMovement, ...sess.movements],
        };
      })
    );
  };

  const handleOpenCashSession = (openingBalance: number, registerName: string) => {
    const newSession: CashSession = {
      id: `cash-sess-${Date.now()}`,
      registerCode: registerName.includes("Taller") ? "CAJA-02" : "CAJA-01",
      registerName,
      status: "OPEN",
      openedAt: "Ahora",
      openedBy: user?.username ?? "caja",
      openingBalance,
      movements: [],
    };
    setCashSessions((prev) => [newSession, ...prev]);
  };

  const handleAddCashMovement = (
    movement: Omit<CashMovement, "id" | "createdAt" | "actor">
  ) => {
    setCashSessions((prev) =>
      prev.map((sess) => {
        if (sess.status !== "OPEN") return sess;
        return {
          ...sess,
          movements: [
            {
              ...movement,
              id: `cm-${Date.now()}`,
              createdAt: "Ahora",
              actor: user?.username ?? "caja",
            },
            ...sess.movements,
          ],
        };
      })
    );
  };

  const handleCloseCashSession = (countedCash: number, notes: string) => {
    setCashSessions((prev) =>
      prev.map((sess) => {
        if (sess.status !== "OPEN") return sess;
        const cashIn = sess.movements
          .filter((m) => m.direction === "IN" && m.paymentMethod === "CASH")
          .reduce((s, m) => s + m.amount, 0);
        const cashOut = sess.movements
          .filter((m) => m.direction === "OUT" && m.paymentMethod === "CASH")
          .reduce((s, m) => s + m.amount, 0);
        const expected = sess.openingBalance + cashIn - cashOut;

        return {
          ...sess,
          status: "CLOSED",
          closedAt: "Ahora",
          closedBy: user?.username ?? "admin",
          expectedClosingCash: expected,
          countedClosingCash: countedCash,
          differenceAmount: countedCash - expected,
          closingNotes: notes,
        };
      })
    );
  };

  const handleCreateOrder = (order: WorkOrderCard) => {
    setWorkOrders((prev) => [order, ...prev]);
  };

  const handleMoveOrder = (orderId: string, nextStatus: KanbanColumnId) => {
    setWorkOrders((prev) =>
      prev.map((order) => (order.id === orderId ? { ...order, status: nextStatus } : order))
    );
  };

  const handleCreateProduct = (
    item: OmniboxItem,
    initialQty: number,
    reference: string
  ) => {
    setCatalog((prev) => [item, ...prev]);
    if (item.item_type !== "SERVICE" && initialQty > 0) {
      setKardex((prev) => [
        {
          id: `kdx-${Date.now()}-${item.sku}`,
          createdAt: "Ahora",
          sku: item.sku,
          itemName: item.name,
          movementType: "PURCHASE_IN",
          qtyDelta: `+${initialQty.toFixed(3)}`,
          balanceBefore: "0.000",
          balanceAfter: initialQty.toFixed(3),
          reference,
          actor: user?.username ?? "almacen",
        },
        ...prev,
      ]);
    }
  };

  const handleUpdateProduct = (updated: OmniboxItem) => {
    setCatalog((prev) =>
      prev.map((item) =>
        item.catalog_item_id === updated.catalog_item_id ? updated : item
      )
    );
  };

  const handleRegisterStockMovement = (payload: {
    catalogItemId: string;
    movementType: ManualMovementType;
    qty: number;
    reference: string;
    notes: string;
  }) => {
    const isOut = payload.movementType === "ADJUSTMENT_OUT";
    const deltaSigned = isOut ? -payload.qty : payload.qty;
    let newEntry: KardexEntry | null = null;

    setCatalog((prev) =>
      prev.map((item) => {
        if (item.catalog_item_id !== payload.catalogItemId) return item;
        const beforePhysical = Number(item.physical_qty);
        const reserved = Number(item.reserved_qty);
        const afterPhysical = Math.max(reserved, beforePhysical + deltaSigned);
        const afterAvailable = Math.max(0, afterPhysical - reserved);

        newEntry = {
          id: `kdx-${Date.now()}-${item.sku}`,
          createdAt: "Ahora",
          sku: item.sku,
          itemName: item.name,
          movementType: payload.movementType,
          qtyDelta: `${deltaSigned >= 0 ? "+" : ""}${deltaSigned.toFixed(3)}`,
          balanceBefore: beforePhysical.toFixed(3),
          balanceAfter: afterPhysical.toFixed(3),
          reference: payload.notes
            ? `${payload.reference} · ${payload.notes}`
            : payload.reference,
          actor: user?.username ?? "almacen",
        };

        return {
          ...item,
          physical_qty: afterPhysical.toFixed(3),
          available_qty: afterAvailable.toFixed(3),
        };
      })
    );

    if (newEntry) {
      const entryToInsert = newEntry;
      setKardex((prev) => [entryToInsert, ...prev]);
    }
  };

  const handleAddUserAudit = (event: UserAuditEvent) => {
    setUserAuditEvents((prev) => [event, ...prev]);
  };

  const handleOwnPasswordChanged = (revokeOtherSessions: boolean) => {
    if (!user) return;
    setUser((prev) => (prev ? { ...prev, must_change_password: false } : prev));
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.username === user.username
          ? {
              ...u,
              must_change_password: false,
              password_changed_at: "Ahora",
              active_sessions: revokeOtherSessions ? 1 : u.active_sessions,
            }
          : u
      )
    );
    handleAddUserAudit({
      id: `aud-${Date.now()}`,
      created_at: "Ahora",
      actor_username: user.username,
      action: "OWN_PASSWORD_CHANGED",
      target_username: user.username,
      reason: revokeOtherSessions
        ? "Cambio de contraseña propia + cierre de otras sesiones"
        : "Cambio de contraseña propia",
    });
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
        managedUsers={managedUsers}
        onToggleTheme={toggleTheme}
        onAuthenticated={(authUser) => {
          setUser(authUser);
          setTab("dashboard");
          if (authUser.must_change_password) {
            setChangePasswordOpen(true);
          }
        }}
      />
    );
  }

  const canManageUsers =
    user.role_code === "SUPER_ADMIN" ||
    user.role_code === "ADMIN" ||
    user.permissions.includes("users.manage");

  const hasOpenCash = cashSessions.some((s) => s.status === "OPEN");

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: ReactNode;
    badge?: number | string;
  }> = [
    { id: "dashboard", label: "Panel General", icon: <IconDashboard size={18} /> },
    {
      id: "pos",
      label: "Mostrador POS",
      icon: <IconPos size={18} />,
      badge: posLines.length > 0 ? posLines.length : undefined,
    },
    {
      id: "customers",
      label: "Clientes y Vehículos",
      icon: <IconUsers size={18} />,
      badge: customers.length,
    },
    {
      id: "cash",
      label: "Caja & Arqueo",
      icon: <IconWallet size={18} />,
      badge: hasOpenCash ? "ON" : "OFF",
    },
    {
      id: "workshop",
      label: "Órdenes de Taller",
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
    ...(canManageUsers
      ? [
          {
            id: "users" as ActiveTab,
            label: "Usuarios y Permisos",
            icon: <IconUsers size={18} />,
            badge: managedUsers.filter((u) => u.is_active).length,
          },
        ]
      : []),
  ];

  const pageTitles: Record<ActiveTab, string> = {
    dashboard: "Panel Operativo",
    pos: "Mostrador POS & Facturación",
    customers: "Clientes, Vehículos y Descuentos",
    cash: "Caja, Movimientos & Arqueo",
    workshop: "Órdenes de Taller (OT)",
    inventory: "Inventario & Kardex Inmutable",
    invoices: "Comprobantes Electrónicos SUNAT",
    users: "Usuarios, Roles y Seguridad",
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
            onClick={() => setChangePasswordOpen(true)}
            title="Cambiar contraseña"
          >
            <IconKey size={18} />
            {!sidebarCollapsed && <span>Cambiar Contraseña</span>}
          </button>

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
              cashierUsername={user.username}
              cashIsOpen={hasOpenCash}
              catalog={catalog}
              customers={customers}
              selectedCustomerId={selectedPosCustomerId}
              onSelectCustomer={setSelectedPosCustomerId}
              lines={posLines}
              onChangeLines={setPosLines}
              onSaleRecorded={handleSaleRecorded}
              onGoToCash={() => navigateTo("cash")}
            />
          )}

          {tab === "customers" && (
            <CustomersView
              customers={customers}
              onAddCustomer={(c) => setCustomers((prev) => [c, ...prev])}
              onUpdateCustomer={(updated) =>
                setCustomers((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
              }
              onSelectForPos={(c) => {
                setSelectedPosCustomerId(c.id);
                navigateTo("pos");
              }}
            />
          )}

          {tab === "cash" && (
            <CashRegisterView
              currentUsername={user.username}
              sessions={cashSessions}
              onOpenSession={handleOpenCashSession}
              onAddMovement={handleAddCashMovement}
              onCloseSession={handleCloseCashSession}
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
              branchId={user.branch_id}
              warehouseId={user.warehouse_id}
              actorUsername={user.username}
              catalog={catalog}
              kardex={kardex}
              onAddToPos={handleAddToPos}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
              onRegisterMovement={handleRegisterStockMovement}
            />
          )}

          {tab === "invoices" && <InvoicesView invoices={invoices} />}

          {tab === "users" && (
            <UsersManagement
              currentUser={user}
              users={managedUsers}
              auditEvents={userAuditEvents}
              onUsersChange={setManagedUsers}
              onAddAuditEvent={handleAddUserAudit}
              onOpenOwnPasswordModal={() => setChangePasswordOpen(true)}
            />
          )}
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

      <ChangePasswordModal
        user={user}
        open={changePasswordOpen}
        forced={Boolean(user.must_change_password)}
        onClose={() => setChangePasswordOpen(false)}
        onPasswordChanged={handleOwnPasswordChanged}
      />
    </div>
  );
}
