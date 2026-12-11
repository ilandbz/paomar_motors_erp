import { OmniboxItem } from "../api/client";

export type KanbanColumnId =
  | "RECEPTION"
  | "DIAGNOSIS"
  | "WAITING_PARTS"
  | "IN_REPAIR"
  | "READY_FOR_DELIVERY";

export interface WorkOrderCard {
  id: string;
  orderNumber: string;
  plate: string;
  vin: string;
  vehicle: string;
  customerName: string;
  mileageKm: number;
  technician: string;
  status: KanbanColumnId;
  serviceSummary: string;
  reservedPartsCount: number;
  vouchersCount: number;
  estimatedTotal: number;
  createdAt: string;
}

export interface KardexEntry {
  id: string;
  createdAt: string;
  sku: string;
  itemName: string;
  movementType:
    | "PURCHASE_IN"
    | "POS_SALE_OUT"
    | "WORKSHOP_RESERVE"
    | "WORKSHOP_VOUCHER_OUT"
    | "WORKSHOP_SALE_OUT";
  qtyDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  reference: string;
  actor: string;
}

export interface SunatDocument {
  id: string;
  issuedAt: string;
  documentType: "01" | "03" | "NV";
  seriesNumber: string;
  customerDoc: string;
  customerName: string;
  subtotal: number;
  igv: number;
  total: number;
  taxSummary: "Gravado (10)" | "Exonerado Amazonía (20)" | "Mixto (10 + 20)";
  sunatStatus: "ACCEPTED" | "QUEUED_OUTBOX" | "REJECTED";
  lines: Array<{
    name: string;
    qty: number;
    unitPrice: number;
    taxAffectation: "10" | "20" | "30";
  }>;
}

export const INITIAL_CATALOG: OmniboxItem[] = [
  {
    catalog_item_id: "01940000-0000-7000-8000-000000000401",
    sku: "REP-HILUX-001",
    oem_code: "15600-41010",
    name: "Filtro de Aceite Toyota Hilux 2KD / 1KD Original",
    item_type: "PART",
    workshop_dispatch_mode: "RESERVE_ON_APPROVE",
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
