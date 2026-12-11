import { ManagedUser, OmniboxItem, RoleCode, UserAuditEvent } from "../api/client";

export type KanbanColumnId =
  | "RECEPTION"
  | "DIAGNOSIS"
  | "WAITING_PARTS"
  | "IN_REPAIR"
  | "READY_FOR_DELIVERY";

export interface WorkOrderItem {
  id: string;
  catalogItemId?: string;
  sku?: string;
  description: string;
  itemType: "PART" | "LUBRICANT_BULK" | "SERVICE";
  dispatchMode: "SERVICE" | "RESERVE_ON_APPROVE" | "IMMEDIATE_VOUCHER";
  qty: number;
  unitPrice: number;
  taxAffectation: "10" | "20" | "30";
  customerSupplied?: boolean;
  stockReserved?: boolean;
  voucherIssued?: boolean;
  voucherNumber?: string;
}

export interface WorkOrderCard {
  id: string;
  orderNumber: string;
  plate: string;
  vin: string;
  vehicle: string;
  customerName: string;
  customerDoc?: string;
  mileageKm: number;
  technician: string;
  status: KanbanColumnId;
  serviceSummary: string;
  reservedPartsCount: number;
  vouchersCount: number;
  estimatedTotal: number;
  createdAt: string;
  billedInvoiceNumber?: string;
  items?: WorkOrderItem[];
}

export interface KardexEntry {
  id: string;
  createdAt: string;
  sku: string;
  itemName: string;
  movementType:
    | "PURCHASE_IN"
    | "DIRECT_PURCHASE_IN"
    | "POS_SALE_OUT"
    | "WORKSHOP_RESERVE"
    | "WORKSHOP_VOUCHER_OUT"
    | "WORKSHOP_SALE_OUT"
    | "ADJUSTMENT_IN"
    | "ADJUSTMENT_OUT";
  qtyDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  reference: string;
  actor: string;
}

export type PaymentMethod = "CASH" | "YAPE_PLIN" | "CARD" | "TRANSFER";

export interface SunatDocument {
  id: string;
  issuedAt: string;
  documentType: "01" | "03" | "07" | "NV";
  seriesNumber: string;
  relatedSeriesNumber?: string;
  creditNoteReason?: string;
  customerDoc: string;
  customerName: string;
  paymentMethod?: PaymentMethod;
  cashReceived?: number;
  changeGiven?: number;
  cashierName?: string;
  subtotal: number;
  discountPercent?: number;
  discountAmount?: number;
  igv: number;
  total: number;
  taxSummary: "Gravado (10)" | "Exonerado Amazonía (20)" | "Mixto (10 + 20)";
  sunatStatus: "ACCEPTED" | "QUEUED_OUTBOX" | "REJECTED" | "VOIDED";
  lines: Array<{
    name: string;
    qty: number;
    unitPrice: number;
    taxAffectation: "10" | "20" | "30";
  }>;
}

export interface CashMovement {
  id: string;
  createdAt: string;
  movementType:
    | "OPENING"
    | "SALE_IN"
    | "WORKSHOP_IN"
    | "MANUAL_IN"
    | "EXPENSE_OUT"
    | "BANK_DEPOSIT_OUT";
  paymentMethod: PaymentMethod;
  direction: "IN" | "OUT";
  amount: number;
  reference: string;
  notes: string;
  actor: string;
}

export interface CashSession {
  id: string;
  registerCode: string;
  registerName: string;
  status: "OPEN" | "CLOSED";
  openedAt: string;
  closedAt?: string;
  openedBy: string;
  closedBy?: string;
  openingBalance: number;
  expectedClosingCash?: number;
  countedClosingCash?: number;
  differenceAmount?: number;
  closingNotes?: string;
  movements: CashMovement[];
}

export const INITIAL_CATALOG: OmniboxItem[] = [
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000401",
    sku: "REP-HILUX-001",
    oem_code: "15600-41010",
    name: "Filtro de Aceite Toyota Hilux 2KD / 1KD Original",
    item_type: "PART",
    workshop_dispatch_mode: "RESERVE_ON_APPROVE",
    unit_of_measure: "NIU",
    brand: "Toyota Genuine",
    size_spec: "102mm x 74mm",
    color: "Negro",
    specs: { Rosca: "3/4\"-16", Tipo: "Sellado" },
    vehicle_fitment: "Toyota Hilux 2KD / 1KD / Hiace",
    shelf_location: "A-01-03",
    sale_price: "45.00",
    default_tax_affectation: "10",
    physical_qty: "25.000",
    reserved_qty: "3.000",
    available_qty: "22.000",
  },
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000402",
    sku: "LUB-15W40-GL",
    oem_code: null,
    name: "Aceite Diésel 15W40 CI-4 a Granel (Galón)",
    item_type: "LUBRICANT_BULK",
    workshop_dispatch_mode: "IMMEDIATE_VOUCHER",
    unit_of_measure: "GLL",
    brand: "Mobil Delvac",
    size_spec: "1 Galón (3.785 L)",
    color: "Ámbar",
    specs: { Viscosidad: "15W40", Norma: "API CI-4" },
    vehicle_fitment: "Motores Diésel Pesado / Pick-up",
    shelf_location: "CIL-02",
    sale_price: "78.00",
    default_tax_affectation: "20",
    physical_qty: "55.000",
    reserved_qty: "0.000",
    available_qty: "55.000",
  },
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000403",
    sku: "REP-NAV-018",
    oem_code: "13028-EB300",
    name: "Kit Cadena de Distribución Nissan Navara YD25",
    item_type: "PART",
    workshop_dispatch_mode: "RESERVE_ON_APPROVE",
    unit_of_measure: "KIT",
    brand: "OSK Japón",
    size_spec: "Kit 11 piezas",
    specs: { Motor: "YD25DDTi", Origen: "Japón" },
    vehicle_fitment: "Nissan Navara / Frontier YD25DDTi",
    shelf_location: "B-04-02",
    sale_price: "680.00",
    default_tax_affectation: "10",
    physical_qty: "4.000",
    reserved_qty: "2.000",
    available_qty: "2.000",
  },
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000404",
    sku: "LUB-20W50-LT",
    oem_code: null,
    name: "Aceite Mineral 20W50 SL Gasolinero (Litro)",
    item_type: "LUBRICANT_BULK",
    workshop_dispatch_mode: "IMMEDIATE_VOUCHER",
    unit_of_measure: "LTR",
    brand: "Castrol GTX",
    size_spec: "1 Litro",
    specs: { Viscosidad: "20W50", Norma: "API SL" },
    vehicle_fitment: "Motores Gasolineros / Flota Urbana",
    shelf_location: "CIL-04",
    sale_price: "22.50",
    default_tax_affectation: "20",
    physical_qty: "42.000",
    reserved_qty: "0.000",
    available_qty: "42.000",
  },
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000405",
    sku: "REP-FRN-092",
    oem_code: "04465-0K240",
    name: "Pastillas de Freno Delanteras Cerámicas Hilux Revo",
    item_type: "PART",
    workshop_dispatch_mode: "RESERVE_ON_APPROVE",
    unit_of_measure: "JGO",
    brand: "Brembo",
    size_spec: "Eje Delantero (4 uds)",
    color: "Rojo / Cerámico",
    specs: { Material: "Cerámico", Eje: "Delantero" },
    vehicle_fitment: "Toyota Hilux Revo 2016-2025",
    shelf_location: "C-02-01",
    sale_price: "165.00",
    default_tax_affectation: "10",
    physical_qty: "11.000",
    reserved_qty: "1.000",
    available_qty: "10.000",
  },
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000406",
    sku: "REP-EMB-041",
    oem_code: "31250-0K204",
    name: "Kit de Embrague Completo (Disco + Plato + Collarín)",
    item_type: "PART",
    workshop_dispatch_mode: "RESERVE_ON_APPROVE",
    unit_of_measure: "KIT",
    brand: "Aisin",
    size_spec: "275mm / 21 estrías",
    specs: { Incluye: "Disco + Plato + Collarín" },
    vehicle_fitment: "Toyota Hilux 1KD / Fortuner",
    shelf_location: "D-01-01",
    sale_price: "890.00",
    default_tax_affectation: "10",
    physical_qty: "2.000",
    reserved_qty: "2.000",
    available_qty: "0.000",
  },
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000407",
    sku: "LUB-80W90-GL",
    oem_code: null,
    name: "Valvulina Transmisión 80W90 GL-5 (Galón)",
    item_type: "LUBRICANT_BULK",
    workshop_dispatch_mode: "IMMEDIATE_VOUCHER",
    unit_of_measure: "GLL",
    size_spec: "1 Galón",
    specs: { Viscosidad: "80W90", Norma: "API GL-5" },
    vehicle_fitment: "Cajas Mecánicas y Coronas 4x4",
    shelf_location: "CIL-06",
    sale_price: "94.00",
    default_tax_affectation: "20",
    physical_qty: "18.000",
    reserved_qty: "0.000",
    available_qty: "18.000",
  },
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000408",
    sku: "SRV-MANT-001",
    oem_code: null,
    name: "Servicio Mantenimiento Preventivo 10,000 km + Escáner",
    item_type: "SERVICE",
    workshop_dispatch_mode: "RESERVE_ON_APPROVE",
    unit_of_measure: "ZZ",
    specs: { Duración: "90 min", Incluye: "Escáner OBD2" },
    vehicle_fitment: "Vehículos Diésel y Gasolineros",
    shelf_location: "BAHÍA-01",
    sale_price: "180.00",
    default_tax_affectation: "10",
    physical_qty: "999.000",
    reserved_qty: "0.000",
    available_qty: "999.000",
  },
];

export const INITIAL_WORK_ORDERS: WorkOrderCard[] = [
  {
    id: "ot-101",
    orderNumber: "OT-2026-0142",
    plate: "B8K-741",
    vin: "8AJFR22G404512389",
    vehicle: "Toyota Hilux 4x4 2KD Diésel",
    customerName: "Transportes Selva Norte S.A.C.",
    mileageKm: 148200,
    technician: "C. Mendoza",
    status: "IN_REPAIR",
    serviceSummary: "Cambio kit embrague + cambio aceite 15W40 + revisión frenos",
    reservedPartsCount: 2,
    vouchersCount: 1,
    estimatedTotal: 1248.0,
    createdAt: "Hoy 08:35",
    customerDoc: "20601234567",
    items: [
      {
        id: "woi-1",
        catalogItemId: "01940000-0000-7000-8000-000000000405",
        sku: "REP-EMB-041",
        description: "Kit de Embrague Completo (Disco + Plato + Collarín)",
        itemType: "PART",
        dispatchMode: "RESERVE_ON_APPROVE",
        qty: 1,
        unitPrice: 890,
        taxAffectation: "10",
        stockReserved: true,
      },
      {
        id: "woi-2",
        catalogItemId: "01940000-0000-7000-8000-000000000402",
        sku: "LUB-15W40-GL",
        description: "Aceite Diésel 15W40 CI-4 a Granel (Galón)",
        itemType: "LUBRICANT_BULK",
        dispatchMode: "IMMEDIATE_VOUCHER",
        qty: 2,
        unitPrice: 78,
        taxAffectation: "20",
        voucherIssued: true,
        voucherNumber: "VC-2026-0088",
      },
      {
        id: "woi-3",
        catalogItemId: "01940000-0000-7000-8000-000000000408",
        sku: "SRV-MANT-001",
        description: "Servicio Mantenimiento Preventivo 10,000 km + Escáner",
        itemType: "SERVICE",
        dispatchMode: "SERVICE",
        qty: 1,
        unitPrice: 180,
        taxAffectation: "10",
      },
    ],
  },
  {
    id: "ot-102",
    orderNumber: "OT-2026-0143",
    plate: "M4P-912",
    vin: "MNTVCUD40Z0041298",
    vehicle: "Nissan Navara YD25 2021",
    customerName: "Constructora Amazónica E.I.R.L.",
    mileageKm: 96450,
    technician: "R. Paredes",
    status: "WAITING_PARTS",
    serviceSummary: "Ruido en distribución — Kit cadena reservado en almacén",
    reservedPartsCount: 1,
    vouchersCount: 0,
    estimatedTotal: 980.0,
    createdAt: "Hoy 09:10",
  },
  {
    id: "ot-103",
    orderNumber: "OT-2026-0144",
    plate: "D2L-508",
    vin: "8AJHA8CD2L2189904",
    vehicle: "Toyota Hilux Revo 1GD 2023",
    customerName: "Juan Carlos Salas Ríos",
    mileageKm: 40120,
    technician: "J. Quispe",
    status: "DIAGNOSIS",
    serviceSummary: "Escáner inyectores Common Rail + vibración al frenar",
    reservedPartsCount: 0,
    vouchersCount: 0,
    estimatedTotal: 345.0,
    createdAt: "Hoy 10:20",
  },
  {
    id: "ot-104",
    orderNumber: "OT-2026-0141",
    plate: "C9R-318",
    vin: "MMBJNKB40DD024112",
    vehicle: "Mitsubishi L200 4D56 Diésel",
    customerName: "Agroindustrial Alto Mayo S.A.",
    mileageKm: 182300,
    technician: "C. Mendoza",
    status: "READY_FOR_DELIVERY",
    serviceSummary: "Mantenimiento 10k km, cambio valvulina 80W90 y filtro",
    reservedPartsCount: 1,
    vouchersCount: 2,
    estimatedTotal: 492.0,
    createdAt: "Ayer 16:40",
    customerDoc: "20491122334",
    items: [
      {
        id: "woi-4",
        catalogItemId: "01940000-0000-7000-8000-000000000401",
        sku: "REP-HILUX-001",
        description: "Filtro de Aceite Toyota Hilux 2KD / 1KD Original",
        itemType: "PART",
        dispatchMode: "RESERVE_ON_APPROVE",
        qty: 1,
        unitPrice: 45,
        taxAffectation: "10",
        stockReserved: true,
      },
      {
        id: "woi-5",
        catalogItemId: "01940000-0000-7000-8000-000000000407",
        sku: "LUB-80W90-GL",
        description: "Valvulina Transmisión 80W90 GL-5 (Galón)",
        itemType: "LUBRICANT_BULK",
        dispatchMode: "IMMEDIATE_VOUCHER",
        qty: 2,
        unitPrice: 92,
        taxAffectation: "20",
        voucherIssued: true,
        voucherNumber: "VC-2026-0085",
      },
      {
        id: "woi-6",
        catalogItemId: "01940000-0000-7000-8000-000000000408",
        sku: "SRV-MANT-001",
        description: "Servicio Mantenimiento Preventivo 10,000 km + Escáner",
        itemType: "SERVICE",
        dispatchMode: "SERVICE",
        qty: 1,
        unitPrice: 180,
        taxAffectation: "10",
      },
    ],
  },
  {
    id: "ot-105",
    orderNumber: "OT-2026-0145",
    plate: "F6T-209",
    vin: "JTFSX23P506118822",
    vehicle: "Toyota Hiace 1KD Furgón",
    customerName: "Distribuidora San Martín E.I.R.L.",
    mileageKm: 112900,
    technician: "Sin asignar",
    status: "RECEPTION",
    serviceSummary: "Recepción por pérdida de potencia y humo negro",
    reservedPartsCount: 0,
    vouchersCount: 0,
    estimatedTotal: 220.0,
    createdAt: "Hoy 11:05",
  },
];

export const INITIAL_KARDEX: KardexEntry[] = [
  {
    id: "kdx-1",
    createdAt: "Hoy 10:42",
    sku: "LUB-15W40-GL",
    itemName: "Aceite Diésel 15W40 CI-4 a Granel (Galón)",
    movementType: "WORKSHOP_VOUCHER_OUT",
    qtyDelta: "-2.000",
    balanceBefore: "57.000",
    balanceAfter: "55.000",
    reference: "VALE-0084 · OT-2026-0142",
    actor: "almacen.central",
  },
  {
    id: "kdx-2",
    createdAt: "Hoy 09:28",
    sku: "REP-NAV-018",
    itemName: "Kit Cadena de Distribución Nissan Navara YD25",
    movementType: "WORKSHOP_RESERVE",
    qtyDelta: "0.000 (Res +1)",
    balanceBefore: "4.000",
    balanceAfter: "4.000",
    reference: "OT-2026-0143 (Reserva)",
    actor: "jefe.taller",
  },
  {
    id: "kdx-3",
    createdAt: "Hoy 08:55",
    sku: "REP-HILUX-001",
    itemName: "Filtro de Aceite Toyota Hilux 2KD / 1KD Original",
    movementType: "POS_SALE_OUT",
    qtyDelta: "-2.000",
    balanceBefore: "27.000",
    balanceAfter: "25.000",
    reference: "F001-000184",
    actor: "caja.mostrador",
  },
  {
    id: "kdx-4",
    createdAt: "Ayer 17:15",
    sku: "LUB-80W90-GL",
    itemName: "Valvulina Transmisión 80W90 GL-5 (Galón)",
    movementType: "PURCHASE_IN",
    qtyDelta: "+12.000",
    balanceBefore: "6.000",
    balanceAfter: "18.000",
    reference: "OC-2026-0059",
    actor: "admin.paomar",
  },
];

export const INITIAL_INVOICES: SunatDocument[] = [
  {
    id: "inv-1",
    issuedAt: "Hoy 10:15",
    documentType: "01",
    seriesNumber: "F001-000184",
    customerDoc: "20548712931",
    customerName: "TRANSPORTES SELVA NORTE S.A.C.",
    paymentMethod: "TRANSFER",
    cashierName: "caja.mostrador",
    subtotal: 246.0,
    igv: 16.2,
    total: 262.2,
    taxSummary: "Mixto (10 + 20)",
    sunatStatus: "ACCEPTED",
    lines: [
      {
        name: "Filtro de Aceite Toyota Hilux 2KD / 1KD Original",
        qty: 2,
        unitPrice: 45,
        taxAffectation: "10",
      },
      {
        name: "Aceite Diésel 15W40 CI-4 a Granel (Galón)",
        qty: 2,
        unitPrice: 78,
        taxAffectation: "20",
      },
    ],
  },
  {
    id: "inv-2",
    issuedAt: "Hoy 09:40",
    documentType: "03",
    seriesNumber: "B001-000519",
    customerDoc: "45821904",
    customerName: "CARLOS EDUARDO VELA PEREZ",
    paymentMethod: "YAPE_PLIN",
    cashierName: "caja.mostrador",
    subtotal: 165.0,
    igv: 29.7,
    total: 194.7,
    taxSummary: "Gravado (10)",
    sunatStatus: "ACCEPTED",
    lines: [
      {
        name: "Pastillas de Freno Delanteras Cerámicas Hilux Revo",
        qty: 1,
        unitPrice: 165,
        taxAffectation: "10",
      },
    ],
  },
  {
    id: "inv-3",
    issuedAt: "Hoy 08:50",
    documentType: "03",
    seriesNumber: "B001-000518",
    customerDoc: "00000000",
    customerName: "CLIENTES VARIOS",
    paymentMethod: "CASH",
    cashReceived: 100,
    changeGiven: 10,
    cashierName: "caja.mostrador",
    subtotal: 90.0,
    igv: 0,
    total: 90.0,
    taxSummary: "Exonerado Amazonía (20)",
    sunatStatus: "QUEUED_OUTBOX",
    lines: [
      {
        name: "Aceite Mineral 20W50 SL Gasolinero (Litro)",
        qty: 4,
        unitPrice: 22.5,
        taxAffectation: "20",
      },
    ],
  },
];

export const INITIAL_CASH_SESSIONS: CashSession[] = [
  {
    id: "cash-sess-today",
    registerCode: "CAJA-01",
    registerName: "Caja Principal Mostrador",
    status: "OPEN",
    openedAt: "Hoy 08:00",
    openedBy: "caja.mostrador",
    openingBalance: 350.0,
    movements: [
      {
        id: "cm-4",
        createdAt: "Hoy 10:15",
        movementType: "SALE_IN",
        paymentMethod: "TRANSFER",
        direction: "IN",
        amount: 262.2,
        reference: "F001-000184",
        notes: "TRANSPORTES SELVA NORTE S.A.C.",
        actor: "caja.mostrador",
      },
      {
        id: "cm-3",
        createdAt: "Hoy 09:40",
        movementType: "SALE_IN",
        paymentMethod: "YAPE_PLIN",
        direction: "IN",
        amount: 194.7,
        reference: "B001-000519",
        notes: "CARLOS EDUARDO VELA PEREZ",
        actor: "caja.mostrador",
      },
      {
        id: "cm-2",
        createdAt: "Hoy 09:12",
        movementType: "EXPENSE_OUT",
        paymentMethod: "CASH",
        direction: "OUT",
        amount: 35.0,
        reference: "VALE-CAJA-012",
        notes: "Compra de pernos y trapo industrial para bahía 2",
        actor: "jefe.taller",
      },
      {
        id: "cm-1",
        createdAt: "Hoy 08:50",
        movementType: "SALE_IN",
        paymentMethod: "CASH",
        direction: "IN",
        amount: 90.0,
        reference: "B001-000518",
        notes: "CLIENTES VARIOS",
        actor: "caja.mostrador",
      },
    ],
  },
  {
    id: "cash-sess-yesterday",
    registerCode: "CAJA-01",
    registerName: "Caja Principal Mostrador",
    status: "CLOSED",
    openedAt: "Ayer 08:00",
    closedAt: "Ayer 19:05",
    openedBy: "caja.mostrador",
    closedBy: "admin.paomar",
    openingBalance: 300.0,
    expectedClosingCash: 1245.5,
    countedClosingCash: 1245.5,
    differenceAmount: 0.0,
    closingNotes: "Arqueo cuadrado sin novedades. Remesa a bóveda.",
    movements: [],
  },
];

export const VEHICLE_HISTORY_BY_PLATE: Record<
  string,
  { vin: string; vehicle: string; customerName: string; lastMileageKm: number; lastOil: string }
> = {
  "B8K-741": {
    vin: "8AJFR22G404512389",
    vehicle: "Toyota Hilux 4x4 2KD Diésel",
    customerName: "Transportes Selva Norte S.A.C.",
    lastMileageKm: 148200,
    lastOil: "15W40 CI-4 Diésel",
  },
  "M4P-912": {
    vin: "MNTVCUD40Z0041298",
    vehicle: "Nissan Navara YD25 2021",
    customerName: "Constructora Amazónica E.I.R.L.",
    lastMileageKm: 96450,
    lastOil: "15W40 CI-4 Diésel",
  },
  "C9R-318": {
    vin: "MMBJNKB40DD024112",
    vehicle: "Mitsubishi L200 4D56 Diésel",
    customerName: "Agroindustrial Alto Mayo S.A.",
    lastMileageKm: 182300,
    lastOil: "15W40 CI-4 Diésel",
  },
};

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  description: string;
  permissions: string[];
}

export const ROLE_CATALOG: RoleDefinition[] = [
  {
    code: "SUPER_ADMIN",
    name: "Super Administrador",
    description: "Control absoluto multi-sucursal, gestión de administradores y auditoría",
    permissions: [
      "inventory.read",
      "pos.sell",
      "workshop.voucher.issue",
      "workshop.order.settle",
      "audit.read",
      "users.read",
      "users.manage",
      "users.reset_password",
      "auth.change_own_password",
    ],
  },
  {
    code: "ADMIN",
    name: "Administrador General",
    description: "Control operativo de sucursal, usuarios operativos, SUNAT y auditoría",
    permissions: [
      "inventory.read",
      "pos.sell",
      "workshop.voucher.issue",
      "workshop.order.settle",
      "audit.read",
      "users.read",
      "users.manage",
      "users.reset_password",
      "auth.change_own_password",
    ],
  },
  {
    code: "CAJERO_POS",
    name: "Cajero / Mostrador POS",
    description: "Ventas mostrador, facturación SUNAT y consultas de stock disponible",
    permissions: ["inventory.read", "pos.sell", "auth.change_own_password"],
  },
  {
    code: "JEFE_TALLER",
    name: "Jefe de Taller",
    description: "Gestión de Órdenes de Trabajo, reservas de repuestos y liquidación",
    permissions: ["inventory.read", "workshop.order.settle", "auth.change_own_password"],
  },
  {
    code: "ALMACENERO",
    name: "Almacenero",
    description: "Despacho de vales de consumo en bahía y control de anaqueles/kardex",
    permissions: ["inventory.read", "workshop.voucher.issue", "auth.change_own_password"],
  },
];

export const INITIAL_USERS: ManagedUser[] = [
  {
    id: "01940000-0000-7000-8000-000000000900",
    branch_id: "01940000-0000-7000-8000-000000000001",
    branch_name: "Sede Principal — Paomar Motor's E.I.R.L.",
    username: "superadmin.paomar",
    email: "gerencia@paomarmotors.pe",
    full_name: "Gerencia General Paomar",
    role_code: "SUPER_ADMIN",
    is_active: true,
    must_change_password: false,
    active_sessions: 1,
    last_login_at: "Hoy 08:05",
    password_changed_at: "Hace 12 días",
    created_at: "2026-01-10",
  },
  {
    id: "01940000-0000-7000-8000-000000000901",
    branch_id: "01940000-0000-7000-8000-000000000001",
    branch_name: "Sede Principal — Paomar Motor's E.I.R.L.",
    username: "admin.paomar",
    email: "admin@paomarmotors.pe",
    full_name: "Paomar Administración",
    role_code: "ADMIN",
    is_active: true,
    must_change_password: false,
    active_sessions: 2,
    last_login_at: "Hoy 08:22",
    password_changed_at: "Hace 18 días",
    created_at: "2026-01-12",
  },
  {
    id: "01940000-0000-7000-8000-000000000902",
    branch_id: "01940000-0000-7000-8000-000000000001",
    branch_name: "Sede Principal — Paomar Motor's E.I.R.L.",
    username: "caja.mostrador",
    email: "mostrador01@paomarmotors.pe",
    full_name: "María López Torres",
    role_code: "CAJERO_POS",
    is_active: true,
    must_change_password: false,
    active_sessions: 1,
    last_login_at: "Hoy 08:40",
    password_changed_at: "Hace 25 días",
    created_at: "2026-02-01",
  },
  {
    id: "01940000-0000-7000-8000-000000000903",
    branch_id: "01940000-0000-7000-8000-000000000001",
    branch_name: "Sede Principal — Paomar Motor's E.I.R.L.",
    username: "jefe.taller",
    email: "taller@paomarmotors.pe",
    full_name: "Carlos Mendoza Ruiz",
    role_code: "JEFE_TALLER",
    is_active: true,
    must_change_password: false,
    active_sessions: 1,
    last_login_at: "Hoy 08:30",
    password_changed_at: "Hace 9 días",
    created_at: "2026-02-04",
  },
  {
    id: "01940000-0000-7000-8000-000000000904",
    branch_id: "01940000-0000-7000-8000-000000000001",
    branch_name: "Sede Principal — Paomar Motor's E.I.R.L.",
    username: "almacen.central",
    email: "almacen@paomarmotors.pe",
    full_name: "Jorge Quispe Vargas",
    role_code: "ALMACENERO",
    is_active: true,
    must_change_password: true,
    active_sessions: 1,
    last_login_at: "Hoy 09:05",
    password_changed_at: "Clave temporal",
    created_at: "2026-03-14",
  },
];

export const INITIAL_USER_AUDIT: UserAuditEvent[] = [
  {
    id: "aud-1",
    created_at: "Hoy 09:02",
    actor_username: "superadmin.paomar",
    action: "ADMIN_PASSWORD_RESET",
    target_username: "almacen.central",
    reason: "Restablecimiento por cambio de turno + rotación obligatoria",
  },
  {
    id: "aud-2",
    created_at: "Ayer 18:10",
    actor_username: "admin.paomar",
    action: "USER_CREATED",
    target_username: "caja.mostrador",
    reason: "Alta de cajera titular para Mostrador POS",
  },
  {
    id: "aud-3",
    created_at: "Hace 9 días",
    actor_username: "jefe.taller",
    action: "OWN_PASSWORD_CHANGED",
    target_username: "jefe.taller",
    reason: "Rotación periódica de contraseña propia",
  },
];

export type CustomerTier = "STANDARD" | "FREQUENT" | "WORKSHOP_ALLY" | "CORPORATE_FLEET";

export interface CustomerVehicle {
  id: string;
  plate: string;
  brandModel: string;
  year: number;
  mileageKm: number;
  lastOilChange?: string;
}

export interface CustomerProfile {
  id: string;
  docType: "DNI" | "RUC";
  docNumber: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  tier: CustomerTier;
  discountPercent: number;
  purchasesCount: number;
  totalSpent: number;
  lastVisit: string;
  notes?: string;
  vehicles: CustomerVehicle[];
}

export const CUSTOMER_TIER_CONFIG: Record<
  CustomerTier,
  { label: string; defaultDiscount: number; badgeClass: string }
> = {
  STANDARD: {
    label: "Estándar",
    defaultDiscount: 0,
    badgeClass: "pm-badge--neutral",
  },
  FREQUENT: {
    label: "Cliente Frecuente",
    defaultDiscount: 5,
    badgeClass: "pm-badge--ok",
  },
  WORKSHOP_ALLY: {
    label: "Taller Aliado",
    defaultDiscount: 10,
    badgeClass: "pm-badge--info",
  },
  CORPORATE_FLEET: {
    label: "Flota Corporativa",
    defaultDiscount: 12,
    badgeClass: "pm-badge--warn",
  },
};

export const INITIAL_CUSTOMERS: CustomerProfile[] = [
  {
    id: "cust-1",
    docType: "RUC",
    docNumber: "20601234567",
    name: "TRANSPORTES SELVA SUR S.A.C.",
    phone: "982 441 120",
    email: "flota@selvasur.pe",
    address: "Av. Fitzcarrald 840, Puerto Maldonado",
    tier: "CORPORATE_FLEET",
    discountPercent: 12,
    purchasesCount: 18,
    totalSpent: 14820.5,
    lastVisit: "Hoy 08:45",
    notes: "Flota de 6 camionetas Hilux. Mantenimiento cada 5,000 km.",
    vehicles: [
      {
        id: "veh-1",
        plate: "X3K-842",
        brandModel: "Toyota Hilux 2KD 4x4",
        year: 2021,
        mileageKm: 118400,
        lastOilChange: "Hace 2 semanas",
      },
      {
        id: "veh-2",
        plate: "X4M-119",
        brandModel: "Toyota Hilux Revo 1GD",
        year: 2023,
        mileageKm: 64200,
        lastOilChange: "Hace 1 mes",
      },
    ],
  },
  {
    id: "cust-2",
    docType: "DNI",
    docNumber: "45821930",
    name: "CARLOS MENDOZA QUISPE",
    phone: "974 510 883",
    email: "cmendoza.auto@gmail.com",
    address: "Jr. León Velarde 312",
    tier: "FREQUENT",
    discountPercent: 5,
    purchasesCount: 9,
    totalSpent: 3290.0,
    lastVisit: "Ayer 16:20",
    notes: "Prefiere aceite 15W40 CI-4 a granel y filtros originales.",
    vehicles: [
      {
        id: "veh-3",
        plate: "A9B-504",
        brandModel: "Nissan Navara YD25",
        year: 2019,
        mileageKm: 142500,
        lastOilChange: "Hace 3 meses",
      },
    ],
  },
  {
    id: "cust-3",
    docType: "RUC",
    docNumber: "10419822314",
    name: "MECÁNICA AUTOMOTRIZ EL PROGRESO",
    phone: "986 203 771",
    address: "Av. 26 de Diciembre 1205",
    tier: "WORKSHOP_ALLY",
    discountPercent: 10,
    purchasesCount: 24,
    totalSpent: 9640.0,
    lastVisit: "Hoy 09:10",
    notes: "Taller mecánico aliado — compra repuestos de freno y embrague.",
    vehicles: [],
  },
  {
    id: "cust-4",
    docType: "DNI",
    docNumber: "71204498",
    name: "MARÍA ELENA TORRES VÁSQUEZ",
    phone: "951 884 210",
    tier: "STANDARD",
    discountPercent: 0,
    purchasesCount: 2,
    totalSpent: 485.0,
    lastVisit: "Hace 12 días",
    vehicles: [
      {
        id: "veh-4",
        plate: "B7T-318",
        brandModel: "Toyota Corolla 1.8",
        year: 2020,
        mileageKm: 52100,
        lastOilChange: "Hace 2 meses",
      },
    ],
  },
];

export interface SupplierProfile {
  id: string;
  ruc: string;
  name: string;
  contactName: string;
  phone: string;
  email?: string;
  specialty: string;
}

export interface PurchaseInvoiceLine {
  catalogItemId: string;
  sku: string;
  name: string;
  qty: number;
  unitCost: number;
}

export interface PurchaseInvoice {
  id: string;
  date: string;
  supplierId: string;
  supplierName: string;
  supplierRuc: string;
  invoiceNumber: string;
  paymentCondition: "CONTADO" | "CREDITO_15" | "CREDITO_30";
  paymentStatus: "PAID" | "PENDING";
  totalAmount: number;
  notes?: string;
  lines: PurchaseInvoiceLine[];
}

export const INITIAL_SUPPLIERS: SupplierProfile[] = [
  {
    id: "sup-1",
    ruc: "20100128056",
    name: "IMPORTADORA AUTOMOTRIZ DEL ORIENTE S.A.C.",
    contactName: "Luis Ramírez",
    phone: "981 304 510",
    email: "ventas@auto-oriente.pe",
    specialty: "Repuestos Toyota / Nissan Originales",
  },
  {
    id: "sup-2",
    ruc: "20512984412",
    name: "LUBRICANTES AMAZÓNICOS DISTRIBUIDORA S.R.L.",
    contactName: "Patricia Vela",
    phone: "975 612 889",
    email: "pedidos@lubriamazon.pe",
    specialty: "Aceites a granel 15W40, 20W50 y Valvulinas",
  },
  {
    id: "sup-3",
    ruc: "20604419201",
    name: "FRENOS Y EMBRAGUES PERÚ S.A.C.",
    contactName: "Jorge Saldaña",
    phone: "992 140 330",
    specialty: "Pastillas cerámicas, kits de embrague y distribución",
  },
];

export const INITIAL_PURCHASES: PurchaseInvoice[] = [
  {
    id: "pur-1",
    date: "Ayer 14:20",
    supplierId: "sup-2",
    supplierName: "LUBRICANTES AMAZÓNICOS DISTRIBUIDORA S.R.L.",
    supplierRuc: "20512984412",
    invoiceNumber: "F004-002918",
    paymentCondition: "CREDITO_15",
    paymentStatus: "PENDING",
    totalAmount: 1840.0,
    notes: "Cilindros de aceite 15W40 CI-4 y valvulina 80W90",
    lines: [
      {
        catalogItemId: "01940000-0000-7000-8000-000000000402",
        sku: "LUB-15W40-GL",
        name: "Aceite Diésel 15W40 CI-4 a Granel (Galón)",
        qty: 20,
        unitCost: 56.0,
      },
      {
        catalogItemId: "01940000-0000-7000-8000-000000000407",
        sku: "LUB-80W90-GL",
        name: "Valvulina Transmisión 80W90 GL-5 (Galón)",
        qty: 10,
        unitCost: 72.0,
      },
    ],
  },
  {
    id: "pur-2",
    date: "Hace 4 días",
    supplierId: "sup-1",
    supplierName: "IMPORTADORA AUTOMOTRIZ DEL ORIENTE S.A.C.",
    supplierRuc: "20100128056",
    invoiceNumber: "F001-018442",
    paymentCondition: "CONTADO",
    paymentStatus: "PAID",
    totalAmount: 1120.0,
    notes: "Reposición de filtros Hilux y pastillas cerámicas",
    lines: [
      {
        catalogItemId: "01940000-0000-7000-8000-000000000401",
        sku: "REP-HILUX-001",
        name: "Filtro de Aceite Toyota Hilux 2KD / 1KD Original",
        qty: 16,
        unitCost: 27.5,
      },
      {
        catalogItemId: "01940000-0000-7000-8000-000000000404",
        sku: "REP-FRN-092",
        name: "Pastillas de Freno Delanteras Cerámicas Hilux Revo",
        qty: 6,
        unitCost: 113.33,
      },
    ],
  },
];

export interface QuotationLine {
  catalogItemId: string;
  sku: string;
  name: string;
  itemType: "PART" | "LUBRICANT_BULK" | "SERVICE";
  qty: number;
  unitPrice: number;
  taxAffectation: "10" | "20" | "30";
}

export interface QuotationRecord {
  id: string;
  code: string;
  createdAt: string;
  validUntil: string;
  customerId?: string;
  customerDoc: string;
  customerName: string;
  customerPhone?: string;
  vehiclePlate?: string;
  vehicleLabel?: string;
  discountPercent: number;
  total: number;
  status: "OPEN" | "CONVERTED_POS" | "CONVERTED_OT";
  notes?: string;
  lines: QuotationLine[];
}

export const INITIAL_QUOTATIONS: QuotationRecord[] = [
  {
    id: "cot-1",
    code: "COT-2026-0041",
    createdAt: "Hoy 09:30",
    validUntil: "Válida 7 días",
    customerId: "cust-1",
    customerDoc: "20601234567",
    customerName: "TRANSPORTES SELVA SUR S.A.C.",
    customerPhone: "982441120",
    vehiclePlate: "X3K-842",
    vehicleLabel: "Toyota Hilux 2KD 4x4",
    discountPercent: 12,
    total: 420.11,
    status: "OPEN",
    notes: "Mantenimiento preventivo 120,000 km + cambio de aceite 15W40",
    lines: [
      {
        catalogItemId: "01940000-0000-7000-8000-000000000401",
        sku: "REP-HILUX-001",
        name: "Filtro de Aceite Toyota Hilux 2KD / 1KD Original",
        itemType: "PART",
        qty: 1,
        unitPrice: 45,
        taxAffectation: "10",
      },
      {
        catalogItemId: "01940000-0000-7000-8000-000000000402",
        sku: "LUB-15W40-GL",
        name: "Aceite Diésel 15W40 CI-4 a Granel (Galón)",
        itemType: "LUBRICANT_BULK",
        qty: 2,
        unitPrice: 78,
        taxAffectation: "20",
      },
      {
        catalogItemId: "01940000-0000-7000-8000-000000000408",
        sku: "SRV-MANT-001",
        name: "Servicio Mantenimiento Preventivo 10,000 km + Escáner",
        itemType: "SERVICE",
        qty: 1,
        unitPrice: 180,
        taxAffectation: "10",
      },
    ],
  },
];

export interface ReceivablePayment {
  id: string;
  date: string;
  amount: number;
  paymentMethod: PaymentMethod;
  reference: string;
  actor: string;
}

export interface ReceivableAccount {
  id: string;
  invoiceNumber: string;
  customerDoc: string;
  customerName: string;
  issuedAt: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  status: "PENDING" | "PARTIAL" | "OVERDUE" | "PAID";
  notes?: string;
  payments: ReceivablePayment[];
}

export const INITIAL_RECEIVABLES: ReceivableAccount[] = [
  {
    id: "rec-1",
    invoiceNumber: "F001-004812",
    customerDoc: "20601234567",
    customerName: "TRANSPORTES SELVA SUR S.A.C.",
    issuedAt: "Hace 18 días",
    dueDate: "Vencida (hace 3 días)",
    totalAmount: 2450.0,
    paidAmount: 1000.0,
    status: "OVERDUE",
    notes: "Mantenimiento preventivo de 2 camionetas Hilux + repuestos",
    payments: [
      {
        id: "pay-1",
        date: "Hace 8 días",
        amount: 1000.0,
        paymentMethod: "TRANSFER",
        reference: "OP-BCP-882190",
        actor: "caja.mostrador",
      },
    ],
  },
  {
    id: "rec-2",
    invoiceNumber: "F001-004839",
    customerDoc: "20491122334",
    customerName: "AGROINDUSTRIAL ALTO MAYO S.A.",
    issuedAt: "Hace 5 días",
    dueDate: "Vence en 10 días",
    totalAmount: 1380.0,
    paidAmount: 0,
    status: "PENDING",
    notes: "Crédito 15 días — Repuestos Mitsubishi L200",
    payments: [],
  },
  {
    id: "rec-3",
    invoiceNumber: "F001-004790",
    customerDoc: "10419822314",
    customerName: "MECÁNICA AUTOMOTRIZ EL PROGRESO",
    issuedAt: "Hace 12 días",
    dueDate: "Cancelada",
    totalAmount: 890.0,
    paidAmount: 890.0,
    status: "PAID",
    notes: "Kit de embrague Hilux",
    payments: [
      {
        id: "pay-2",
        date: "Ayer 15:10",
        amount: 890.0,
        paymentMethod: "YAPE_PLIN",
        reference: "YAPE-986203",
        actor: "caja.mostrador",
      },
    ],
  },
];





