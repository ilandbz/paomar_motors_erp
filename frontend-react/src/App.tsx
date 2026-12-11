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
  IconBarChart,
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
import { PurchasesView } from "./components/PurchasesView";
import { QuotationsView } from "./components/QuotationsView";
import { ReceivablesView } from "./components/ReceivablesView";
import { ReportsView } from "./components/ReportsView";
import { SplashScreen } from "./components/SplashScreen";
import { UsersManagement } from "./components/UsersManagement";
import { WorkshopKanban } from "./components/WorkshopKanban";
import { loadPreviewState, savePreviewState } from "./utils/previewStorage";
import {
  CashMovement,
  CashSession,
  CustomerProfile,
  INITIAL_CASH_SESSIONS,
  INITIAL_CATALOG,
  INITIAL_CUSTOMERS,
  INITIAL_INVOICES,
  INITIAL_KARDEX,
  INITIAL_PURCHASES,
  INITIAL_QUOTATIONS,
  INITIAL_RECEIVABLES,
  INITIAL_SUPPLIERS,
  INITIAL_USER_AUDIT,
  INITIAL_USERS,
  INITIAL_WORK_ORDERS,
  KanbanColumnId,
  KardexEntry,
  PaymentMethod,
  PurchaseInvoice,
  QuotationRecord,
  ReceivableAccount,
  SunatDocument,
  SupplierProfile,
  WorkOrderCard,
  WorkOrderItem,
} from "./data/demoData";

type ActiveTab =
  | "dashboard"
  | "pos"
  | "quotations"
  | "customers"
  | "receivables"
  | "cash"
  | "workshop"
  | "inventory"
  | "purchases"
  | "invoices"
  | "reports"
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

  // Estado compartido entre módulos (con persistencia local en Modo Vista Previa)
  const [catalog, setCatalog] = useState<OmniboxItem[]>(() =>
    loadPreviewState("catalog", INITIAL_CATALOG)
  );
  const [customers, setCustomers] = useState<CustomerProfile[]>(() =>
    loadPreviewState("customers", INITIAL_CUSTOMERS)
  );
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>(() =>
    loadPreviewState("suppliers", INITIAL_SUPPLIERS)
  );
  const [purchases, setPurchases] = useState<PurchaseInvoice[]>(() =>
    loadPreviewState("purchases", INITIAL_PURCHASES)
  );
  const [quotations, setQuotations] = useState<QuotationRecord[]>(() =>
    loadPreviewState("quotations", INITIAL_QUOTATIONS)
  );
  const [receivables, setReceivables] = useState<ReceivableAccount[]>(() =>
    loadPreviewState("receivables", INITIAL_RECEIVABLES)
  );
  const [selectedPosCustomerId, setSelectedPosCustomerId] = useState<string | null>(null);
  const [posLines, setPosLines] = useState<PosLine[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrderCard[]>(() =>
    loadPreviewState("workOrders", INITIAL_WORK_ORDERS)
  );
  const [kardex, setKardex] = useState<KardexEntry[]>(() =>
    loadPreviewState("kardex", INITIAL_KARDEX)
  );
  const [invoices, setInvoices] = useState<SunatDocument[]>(() =>
    loadPreviewState("invoices", INITIAL_INVOICES)
  );
  const [cashSessions, setCashSessions] = useState<CashSession[]>(() =>
    loadPreviewState("cashSessions", INITIAL_CASH_SESSIONS)
  );
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>(INITIAL_USERS);
  const [userAuditEvents, setUserAuditEvents] = useState<UserAuditEvent[]>(INITIAL_USER_AUDIT);

  useEffect(() => savePreviewState("catalog", catalog), [catalog]);
  useEffect(() => savePreviewState("customers", customers), [customers]);
  useEffect(() => savePreviewState("suppliers", suppliers), [suppliers]);
  useEffect(() => savePreviewState("purchases", purchases), [purchases]);
  useEffect(() => savePreviewState("quotations", quotations), [quotations]);
  useEffect(() => savePreviewState("receivables", receivables), [receivables]);
  useEffect(() => savePreviewState("workOrders", workOrders), [workOrders]);
  useEffect(() => savePreviewState("kardex", kardex), [kardex]);
  useEffect(() => savePreviewState("invoices", invoices), [invoices]);
  useEffect(() => savePreviewState("cashSessions", cashSessions), [cashSessions]);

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

  const recalcOrderTotals = (order: WorkOrderCard, nextItems: WorkOrderItem[]): WorkOrderCard => {
    const estimatedTotal = nextItems.reduce((sum, it) => {
      if (it.customerSupplied) return sum;
      const base = it.qty * it.unitPrice;
      const igv = it.taxAffectation === "10" ? base * 0.18 : 0;
      return sum + base + igv;
    }, 0);
    const reservedPartsCount = nextItems.filter(
      (it) => !it.customerSupplied && it.dispatchMode === "RESERVE_ON_APPROVE"
    ).length;
    const vouchersCount = nextItems.filter((it) => it.voucherIssued).length;
    return {
      ...order,
      items: nextItems,
      estimatedTotal: Number(estimatedTotal.toFixed(2)),
      reservedPartsCount,
      vouchersCount,
    };
  };

  const handleAddOrderItem = (orderId: string, item: WorkOrderItem) => {
    setWorkOrders((prev) =>
      prev.map((o) => (o.id === orderId ? recalcOrderTotals(o, [...(o.items ?? []), item]) : o))
    );

    if (!item.customerSupplied && item.dispatchMode === "RESERVE_ON_APPROVE" && item.catalogItemId) {
      setCatalog((prev) =>
        prev.map((cat) => {
          if (cat.catalog_item_id !== item.catalogItemId) return cat;
          const phys = Number(cat.physical_qty);
          const nextRes = Number(cat.reserved_qty) + item.qty;
          const nextAvail = Math.max(0, phys - nextRes);
          return {
            ...cat,
            reserved_qty: nextRes.toFixed(3),
            available_qty: nextAvail.toFixed(3),
          };
        })
      );
    }
  };

  const handleRemoveOrderItem = (orderId: string, itemId: string) => {
    const targetOrder = workOrders.find((o) => o.id === orderId);
    const removed = targetOrder?.items?.find((it) => it.id === itemId);
    setWorkOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? recalcOrderTotals(
              o,
              (o.items ?? []).filter((it) => it.id !== itemId)
            )
          : o
      )
    );

    if (removed && !removed.customerSupplied && removed.stockReserved && removed.catalogItemId) {
      setCatalog((prev) =>
        prev.map((cat) => {
          if (cat.catalog_item_id !== removed.catalogItemId) return cat;
          const phys = Number(cat.physical_qty);
          const nextRes = Math.max(0, Number(cat.reserved_qty) - removed.qty);
          const nextAvail = Math.max(0, phys - nextRes);
          return {
            ...cat,
            reserved_qty: nextRes.toFixed(3),
            available_qty: nextAvail.toFixed(3),
          };
        })
      );
    }
  };

  const handleIssueOrderVoucher = (orderId: string, itemId: string) => {
    const targetOrder = workOrders.find((o) => o.id === orderId);
    const item = targetOrder?.items?.find((it) => it.id === itemId);
    if (!targetOrder || !item || item.voucherIssued) return;

    const voucherNumber = `VC-2026-${String(Math.floor(Date.now() / 1000) % 10000).padStart(4, "0")}`;

    setWorkOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const nextItems = (o.items ?? []).map((it) =>
          it.id === itemId ? { ...it, voucherIssued: true, voucherNumber } : it
        );
        return recalcOrderTotals(o, nextItems);
      })
    );

    if (item.catalogItemId) {
      setCatalog((prev) =>
        prev.map((cat) => {
          if (cat.catalog_item_id !== item.catalogItemId) return cat;
          const beforePhys = Number(cat.physical_qty);
          const afterPhys = Math.max(0, beforePhys - item.qty);
          const res = Number(cat.reserved_qty);
          const afterAvail = Math.max(0, afterPhys - res);

          setKardex((kPrev) => [
            {
              id: `kdx-vc-${Date.now()}`,
              createdAt: "Ahora",
              sku: cat.sku,
              itemName: cat.name,
              movementType: "WORKSHOP_VOUCHER_OUT",
              qtyDelta: `-${item.qty.toFixed(3)}`,
              balanceBefore: beforePhys.toFixed(3),
              balanceAfter: afterPhys.toFixed(3),
              reference: `${voucherNumber} (${targetOrder.orderNumber})`,
              actor: user?.username ?? "almacen",
            },
            ...kPrev,
          ]);

          return {
            ...cat,
            physical_qty: afterPhys.toFixed(3),
            available_qty: afterAvail.toFixed(3),
          };
        })
      );
    }
  };

  const handleSettleOrder = (orderId: string, doc: SunatDocument) => {
    const targetOrder = workOrders.find((o) => o.id === orderId);
    if (!targetOrder) return;

    setInvoices((prev) => [doc, ...prev]);

    // Descontar solo repuestos que NO salieron ya por Vale de Consumo (cero doble descuento)
    const itemsToDeduct = (targetOrder.items ?? []).filter(
      (it) =>
        !it.customerSupplied &&
        it.itemType !== "SERVICE" &&
        !it.voucherIssued &&
        it.catalogItemId
    );

    if (itemsToDeduct.length > 0) {
      const newKardex: KardexEntry[] = [];
      setCatalog((prev) =>
        prev.map((cat) => {
          const match = itemsToDeduct.find((it) => it.catalogItemId === cat.catalog_item_id);
          if (!match) return cat;
          const beforePhys = Number(cat.physical_qty);
          const afterPhys = Math.max(0, beforePhys - match.qty);
          const nextRes = match.stockReserved
            ? Math.max(0, Number(cat.reserved_qty) - match.qty)
            : Number(cat.reserved_qty);
          const afterAvail = Math.max(0, afterPhys - nextRes);

          newKardex.push({
            id: `kdx-ot-${Date.now()}-${cat.sku}`,
            createdAt: "Ahora",
            sku: cat.sku,
            itemName: cat.name,
            movementType: "WORKSHOP_SALE_OUT",
            qtyDelta: `-${match.qty.toFixed(3)}`,
            balanceBefore: beforePhys.toFixed(3),
            balanceAfter: afterPhys.toFixed(3),
            reference: `${doc.seriesNumber} (${targetOrder.orderNumber})`,
            actor: user?.username ?? "taller",
          });

          return {
            ...cat,
            physical_qty: afterPhys.toFixed(3),
            reserved_qty: nextRes.toFixed(3),
            available_qty: afterAvail.toFixed(3),
          };
        })
      );
      if (newKardex.length > 0) {
        setKardex((prev) => [...newKardex, ...prev]);
      }
    }

    // Registrar ingreso en el turno de caja abierto
    setCashSessions((prev) =>
      prev.map((sess) => {
        if (sess.status !== "OPEN") return sess;
        const workshopMovement: CashMovement = {
          id: `cm-ot-${Date.now()}`,
          createdAt: "Ahora",
          movementType: "WORKSHOP_IN",
          paymentMethod: doc.paymentMethod ?? "CASH",
          direction: "IN",
          amount: doc.total,
          reference: `${doc.seriesNumber} (${targetOrder.orderNumber})`,
          notes: `${targetOrder.plate} — ${targetOrder.customerName}`,
          actor: user?.username ?? "caja",
        };
        return {
          ...sess,
          movements: [workshopMovement, ...sess.movements],
        };
      })
    );

    setWorkOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: "READY_FOR_DELIVERY",
              billedInvoiceNumber: doc.seriesNumber,
            }
          : o
      )
    );
  };

  const handleRecordPurchase = (purchase: PurchaseInvoice) => {
    setPurchases((prev) => [purchase, ...prev]);

    const newKardex: KardexEntry[] = [];
    setCatalog((prev) =>
      prev.map((cat) => {
        const line = purchase.lines.find((l) => l.catalogItemId === cat.catalog_item_id);
        if (!line) return cat;

        const beforePhys = Number(cat.physical_qty);
        const afterPhys = beforePhys + line.qty;
        const res = Number(cat.reserved_qty);
        const afterAvail = Math.max(0, afterPhys - res);

        newKardex.push({
          id: `kdx-pur-${Date.now()}-${cat.sku}`,
          createdAt: "Ahora",
          sku: cat.sku,
          itemName: cat.name,
          movementType: "PURCHASE_IN",
          qtyDelta: `+${line.qty.toFixed(3)}`,
          balanceBefore: beforePhys.toFixed(3),
          balanceAfter: afterPhys.toFixed(3),
          reference: `${purchase.invoiceNumber} (${purchase.supplierName})`,
          actor: user?.username ?? "almacen",
        });

        return {
          ...cat,
          physical_qty: afterPhys.toFixed(3),
          available_qty: afterAvail.toFixed(3),
        };
      })
    );

    if (newKardex.length > 0) {
      setKardex((prev) => [...newKardex, ...prev]);
    }
  };

  const handleMarkPurchasePaid = (purchaseId: string) => {
    setPurchases((prev) =>
      prev.map((p) => (p.id === purchaseId ? { ...p, paymentStatus: "PAID" } : p))
    );
  };

  const handleConvertQuotationToPos = (q: QuotationRecord) => {
    const nextLines: PosLine[] = [];
    q.lines.forEach((line) => {
      const catItem = catalog.find((c) => c.catalog_item_id === line.catalogItemId);
      if (catItem) {
        nextLines.push({
          item: catItem,
          qty: line.qty,
          taxAffectation: line.taxAffectation,
        });
      }
    });
    if (q.customerId) {
      setSelectedPosCustomerId(q.customerId);
    }
    setPosLines(nextLines);
    setQuotations((prev) =>
      prev.map((item) => (item.id === q.id ? { ...item, status: "CONVERTED_POS" } : item))
    );
    navigateTo("pos");
  };

  const handleConvertQuotationToWorkOrder = (q: QuotationRecord) => {
    const nextNumber = `OT-2026-0${146 + workOrders.length}`;
    const woItems: WorkOrderItem[] = q.lines.map((line, idx) => {
      const cat = catalog.find((c) => c.catalog_item_id === line.catalogItemId);
      const dispatchMode: WorkOrderItem["dispatchMode"] =
        line.itemType === "SERVICE"
          ? "SERVICE"
          : cat?.workshop_dispatch_mode === "IMMEDIATE_VOUCHER"
            ? "IMMEDIATE_VOUCHER"
            : "RESERVE_ON_APPROVE";
      return {
        id: `woi-cot-${Date.now()}-${idx}`,
        catalogItemId: line.catalogItemId,
        sku: line.sku,
        description: line.name,
        itemType: line.itemType,
        dispatchMode,
        qty: line.qty,
        unitPrice: line.unitPrice,
        taxAffectation: line.taxAffectation,
        stockReserved: dispatchMode === "RESERVE_ON_APPROVE",
        voucherIssued: false,
      };
    });

    const newOrder: WorkOrderCard = {
      id: `ot-${Date.now()}`,
      orderNumber: nextNumber,
      plate: q.vehiclePlate || "POR REGISTRAR",
      vin: "POR REGISTRAR",
      vehicle: q.vehicleLabel || "Vehículo desde Cotización",
      customerName: q.customerName,
      customerDoc: q.customerDoc,
      mileageKm: 0,
      technician: "Asignación pendiente",
      status: "RECEPTION",
      serviceSummary: q.notes || `Generada desde ${q.code}`,
      reservedPartsCount: woItems.filter((it) => it.dispatchMode === "RESERVE_ON_APPROVE").length,
      vouchersCount: 0,
      estimatedTotal: q.total,
      createdAt: "Ahora",
      items: woItems,
    };

    setWorkOrders((prev) => [newOrder, ...prev]);
    setQuotations((prev) =>
      prev.map((item) => (item.id === q.id ? { ...item, status: "CONVERTED_OT" } : item))
    );
    navigateTo("workshop");
  };

  const handleRecordReceivablePayment = (
    receivableId: string,
    amount: number,
    paymentMethod: PaymentMethod,
    reference: string
  ) => {
    const target = receivables.find((r) => r.id === receivableId);
    if (!target) return;

    setReceivables((prev) =>
      prev.map((r) => {
        if (r.id !== receivableId) return r;
        const nextPaid = Number((r.paidAmount + amount).toFixed(2));
        const isFullyPaid = nextPaid >= r.totalAmount - 0.01;
        return {
          ...r,
          paidAmount: Math.min(r.totalAmount, nextPaid),
          status: isFullyPaid ? "PAID" : "PARTIAL",
          dueDate: isFullyPaid ? "Cancelada" : r.dueDate,
          payments: [
            {
              id: `pay-${Date.now()}`,
              date: "Ahora",
              amount,
              paymentMethod,
              reference,
              actor: user?.username ?? "caja",
            },
            ...r.payments,
          ],
        };
      })
    );

    // Ingresar el abono automáticamente al turno de caja abierto
    setCashSessions((prev) =>
      prev.map((sess) => {
        if (sess.status !== "OPEN") return sess;
        const mov: CashMovement = {
          id: `cm-cxc-${Date.now()}`,
          createdAt: "Ahora",
          movementType: "SALE_IN",
          paymentMethod,
          direction: "IN",
          amount,
          reference: `${reference} (${target.invoiceNumber})`,
          notes: `Abono CxC — ${target.customerName}`,
          actor: user?.username ?? "caja",
        };
        return {
          ...sess,
          movements: [mov, ...sess.movements],
        };
      })
    );
  };

  const handleIssueCreditNote = (
    originalDoc: SunatDocument,
    reasonCode: string,
    reasonLabel: string,
    returnStock: boolean,
    refundCash: boolean
  ) => {
    const ncPrefix = originalDoc.documentType === "01" ? "FC01" : "BC01";
    const correlative = Math.floor(Date.now() / 1000) % 100000;
    const ncSeriesNumber = `${ncPrefix}-${String(correlative).padStart(6, "0")}`;

    const creditNote: SunatDocument = {
      ...originalDoc,
      id: `nc-${Date.now()}`,
      issuedAt: "Ahora",
      documentType: "07",
      seriesNumber: ncSeriesNumber,
      relatedSeriesNumber: originalDoc.seriesNumber,
      creditNoteReason: `${reasonCode} — ${reasonLabel}`,
      sunatStatus: "QUEUED_OUTBOX",
    };

    setInvoices((prev) => [
      creditNote,
      ...prev.map((d) => (d.id === originalDoc.id ? { ...d, sunatStatus: "VOIDED" as const } : d)),
    ]);

    if (returnStock) {
      const newKardex: KardexEntry[] = [];
      setCatalog((prev) =>
        prev.map((cat) => {
          if (cat.item_type === "SERVICE") return cat;
          const line = originalDoc.lines.find(
            (l) => l.name.toLowerCase() === cat.name.toLowerCase()
          );
          if (!line) return cat;

          const beforePhys = Number(cat.physical_qty);
          const afterPhys = beforePhys + line.qty;
          const res = Number(cat.reserved_qty);
          const afterAvail = Math.max(0, afterPhys - res);

          newKardex.push({
            id: `kdx-nc-${Date.now()}-${cat.sku}`,
            createdAt: "Ahora",
            sku: cat.sku,
            itemName: cat.name,
            movementType: "ADJUSTMENT_IN",
            qtyDelta: `+${line.qty.toFixed(3)}`,
            balanceBefore: beforePhys.toFixed(3),
            balanceAfter: afterPhys.toFixed(3),
            reference: `${ncSeriesNumber} (Anula ${originalDoc.seriesNumber})`,
            actor: user?.username ?? "caja",
          });

          return {
            ...cat,
            physical_qty: afterPhys.toFixed(3),
            available_qty: afterAvail.toFixed(3),
          };
        })
      );
      if (newKardex.length > 0) {
        setKardex((prev) => [...newKardex, ...prev]);
      }
    }

    if (refundCash) {
      setCashSessions((prev) =>
        prev.map((sess) => {
          if (sess.status !== "OPEN") return sess;
          const refundMov: CashMovement = {
            id: `cm-nc-${Date.now()}`,
            createdAt: "Ahora",
            movementType: "EXPENSE_OUT",
            paymentMethod: originalDoc.paymentMethod ?? "CASH",
            direction: "OUT",
            amount: originalDoc.total,
            reference: `${ncSeriesNumber} (Ref: ${originalDoc.seriesNumber})`,
            notes: `Devolución NC — ${originalDoc.customerName}`,
            actor: user?.username ?? "caja",
          };
          return {
            ...sess,
            movements: [refundMov, ...sess.movements],
          };
        })
      );
    }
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
      id: "quotations",
      label: "Cotizaciones",
      icon: <IconReceipt size={18} />,
      badge: quotations.filter((q) => q.status === "OPEN").length || undefined,
    },
    {
      id: "customers",
      label: "Clientes y Vehículos",
      icon: <IconUsers size={18} />,
      badge: customers.length,
    },
    {
      id: "receivables",
      label: "Cuentas por Cobrar",
      icon: <IconWallet size={18} />,
      badge: receivables.filter((r) => r.status !== "PAID").length || undefined,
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
      id: "purchases",
      label: "Compras y Proveedores",
      icon: <IconReceipt size={18} />,
      badge: purchases.filter((p) => p.paymentStatus === "PENDING").length || undefined,
    },
    {
      id: "invoices",
      label: "Comprobantes SUNAT",
      icon: <IconReceipt size={18} />,
      badge: invoices.length,
    },
    {
      id: "reports",
      label: "Reportes",
      icon: <IconBarChart size={18} />,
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
    quotations: "Cotizaciones y Proformas",
    customers: "Clientes, Vehículos y Descuentos",
    receivables: "Cuentas por Cobrar y Créditos",
    cash: "Caja, Movimientos & Arqueo",
    workshop: "Órdenes de Taller (OT)",
    inventory: "Inventario & Kardex Inmutable",
    purchases: "Compras a Proveedores e Ingresos",
    invoices: "Comprobantes Electrónicos SUNAT",
    reports: "Reportes Gerenciales y Contables",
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

          {tab === "quotations" && (
            <QuotationsView
              quotations={quotations}
              customers={customers}
              catalog={catalog}
              onCreateQuotation={(q) => setQuotations((prev) => [q, ...prev])}
              onConvertToPos={handleConvertQuotationToPos}
              onConvertToWorkOrder={handleConvertQuotationToWorkOrder}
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

          {tab === "receivables" && (
            <ReceivablesView
              receivables={receivables}
              customers={customers}
              cashIsOpen={hasOpenCash}
              onAddReceivable={(acc) => setReceivables((prev) => [acc, ...prev])}
              onRecordPayment={handleRecordReceivablePayment}
              onGoToCash={() => navigateTo("cash")}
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
              cashierUsername={user.username}
              cashIsOpen={hasOpenCash}
              catalog={catalog}
              customers={customers}
              orders={workOrders}
              onCreateOrder={handleCreateOrder}
              onMoveOrder={handleMoveOrder}
              onAddOrderItem={handleAddOrderItem}
              onRemoveOrderItem={handleRemoveOrderItem}
              onIssueOrderVoucher={handleIssueOrderVoucher}
              onSettleOrder={handleSettleOrder}
              onGoToCash={() => navigateTo("cash")}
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

          {tab === "purchases" && (
            <PurchasesView
              suppliers={suppliers}
              purchases={purchases}
              catalog={catalog}
              onAddSupplier={(s) => setSuppliers((prev) => [s, ...prev])}
              onRecordPurchase={handleRecordPurchase}
              onMarkPurchasePaid={handleMarkPurchasePaid}
            />
          )}

          {tab === "invoices" && (
            <InvoicesView
              invoices={invoices}
              onIssueCreditNote={handleIssueCreditNote}
            />
          )}

          {tab === "reports" && (
            <ReportsView
              invoices={invoices}
              cashSessions={cashSessions}
              workOrders={workOrders}
              catalog={catalog}
              customers={customers}
            />
          )}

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
