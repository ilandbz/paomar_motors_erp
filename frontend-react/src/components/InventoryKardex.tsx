import { FormEvent, useState } from "react";
import {
  createCatalogItemApi,
  OmniboxItem,
  registerStockMovementApi,
  updateCatalogItemApi,
} from "../api/client";
import { KardexEntry } from "../data/demoData";
import { IconBoxes, IconEdit, IconPlus, IconTrash } from "./Icons";
import { formatUnitLabel, ProductThumbnail } from "./ProductThumbnail";
import { optimizeProductImage } from "../utils/imageOptimizer";

export type ManualMovementType =
  | "PURCHASE_IN"
  | "DIRECT_PURCHASE_IN"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT";

interface InventoryKardexProps {
  branchId: string;
  warehouseId: string;
  actorUsername: string;
  catalog: OmniboxItem[];
  kardex: KardexEntry[];
  onAddToPos: (item: OmniboxItem) => void;
  onCreateProduct: (item: OmniboxItem, initialQty: number, reference: string) => void;
  onUpdateProduct: (item: OmniboxItem) => void;
  onRegisterMovement: (payload: {
    catalogItemId: string;
    movementType: ManualMovementType;
    qty: number;
    reference: string;
    notes: string;
  }) => void;
}

const MOVEMENT_LABELS: Record<KardexEntry["movementType"], { label: string; badge: string }> = {
  PURCHASE_IN: { label: "Ingreso por Compra", badge: "pm-badge--ok" },
  DIRECT_PURCHASE_IN: { label: "Compra Directa OT", badge: "pm-badge--ok" },
  ADJUSTMENT_IN: { label: "Ajuste Positivo (+)", badge: "pm-badge--ok" },
  ADJUSTMENT_OUT: { label: "Ajuste / Merma (−)", badge: "pm-badge--error" },
  POS_SALE_OUT: { label: "Venta Mostrador POS", badge: "pm-badge--brand" },
  WORKSHOP_RESERVE: { label: "Reserva en OT", badge: "pm-badge--warn" },
  WORKSHOP_VOUCHER_OUT: { label: "Vale de Taller", badge: "pm-badge--brand" },
  WORKSHOP_SALE_OUT: { label: "Liquidación OT", badge: "pm-badge--brand" },
};

export function InventoryKardex({
  branchId,
  warehouseId,
  catalog,
  kardex,
  onAddToPos,
  onCreateProduct,
  onUpdateProduct,
  onRegisterMovement,
}: InventoryKardexProps) {
  const [subTab, setSubTab] = useState<"stock" | "kardex">("stock");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "PART" | "LUBRICANT_BULK" | "SERVICE">("ALL");
  const [kardexFilter, setKardexFilter] = useState("");
  const [toast, setToast] = useState<{ type: "ok" | "warn" | "error"; text: string } | null>(null);

  // Modal Nuevo / Editar Producto
  const [productModalMode, setProductModalMode] = useState<"create" | "edit" | null>(null);
  const [editingItem, setEditingItem] = useState<OmniboxItem | null>(null);
  const [sku, setSku] = useState("");
  const [oemCode, setOemCode] = useState("");
  const [name, setName] = useState("");
  const [itemType, setItemType] = useState<"PART" | "LUBRICANT_BULK" | "SERVICE">("PART");
  const [dispatchMode, setDispatchMode] = useState<"RESERVE_ON_APPROVE" | "IMMEDIATE_VOUCHER">(
    "RESERVE_ON_APPROVE"
  );
  const [unitOfMeasure, setUnitOfMeasure] = useState("NIU");
  const [taxAffectation, setTaxAffectation] = useState<"10" | "20" | "30">("10");
  const [shelfLocation, setShelfLocation] = useState("");
  const [vehicleFitment, setVehicleFitment] = useState("");
  const [brand, setBrand] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageStatus, setImageStatus] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [sizeSpec, setSizeSpec] = useState("");
  const [color, setColor] = useState("");
  const [specRows, setSpecRows] = useState<Array<{ key: string; value: string }>>([]);
  const [unitCost, setUnitCost] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [initialQty, setInitialQty] = useState("0");
  const [initialRef, setInitialRef] = useState("INV-INICIAL");
  const [productError, setProductError] = useState<string | null>(null);

  // Modal Ingreso / Ajuste de Stock
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movItemId, setMovItemId] = useState("");
  const [movType, setMovType] = useState<ManualMovementType>("PURCHASE_IN");
  const [movQty, setMovQty] = useState("1");
  const [movCost, setMovCost] = useState("");
  const [movRef, setMovRef] = useState("");
  const [movNotes, setMovNotes] = useState("");
  const [movError, setMovError] = useState<string | null>(null);

  const openCreateProduct = () => {
    setProductModalMode("create");
    setEditingItem(null);
    setSku("");
    setOemCode("");
    setName("");
    setItemType("PART");
    setDispatchMode("RESERVE_ON_APPROVE");
    setUnitOfMeasure("NIU");
    setTaxAffectation("10");
    setShelfLocation("");
    setVehicleFitment("");
    setBrand("");
    setImageUrl("");
    setImageStatus(null);
    setSizeSpec("");
    setColor("");
    setSpecRows([]);
    setUnitCost("");
    setSalePrice("");
    setInitialQty("10");
    setInitialRef(`OC-${new Date().getFullYear()}-001`);
    setProductError(null);
  };

  const openEditProduct = (item: OmniboxItem) => {
    setProductModalMode("edit");
    setEditingItem(item);
    setSku(item.sku);
    setOemCode(item.oem_code ?? "");
    setName(item.name);
    setItemType(item.item_type);
    setDispatchMode(
      item.workshop_dispatch_mode ??
        (item.item_type === "LUBRICANT_BULK" ? "IMMEDIATE_VOUCHER" : "RESERVE_ON_APPROVE")
    );
    setUnitOfMeasure(item.unit_of_measure ?? (item.item_type === "LUBRICANT_BULK" ? "GLL" : "NIU"));
    setTaxAffectation(item.default_tax_affectation);
    setShelfLocation(item.shelf_location ?? "");
    setVehicleFitment(item.vehicle_fitment ?? "");
    setBrand(item.brand ?? "");
    setImageUrl(item.image_url ?? "");
    setImageStatus(null);
    setSizeSpec(item.size_spec ?? "");
    setColor(item.color ?? "");
    setSpecRows(
      item.specs ? Object.entries(item.specs).map(([key, value]) => ({ key, value })) : []
    );
    setUnitCost(item.unit_cost ?? "");
    setSalePrice(item.sale_price);
    setProductError(null);
  };

  const openMovementModal = (preselectedItem?: OmniboxItem) => {
    const physicalItems = catalog.filter((i) => i.item_type !== "SERVICE");
    const chosen = preselectedItem ?? physicalItems[0];
    setMovItemId(chosen?.catalog_item_id ?? "");
    setMovType("PURCHASE_IN");
    setMovQty("1");
    setMovCost(chosen?.unit_cost ?? "");
    setMovRef(`OC-${new Date().getFullYear()}-${String(kardex.length + 60).padStart(4, "0")}`);
    setMovNotes("");
    setMovError(null);
    setMovementModalOpen(true);
  };

  const handleItemTypeChange = (nextType: "PART" | "LUBRICANT_BULK" | "SERVICE") => {
    setItemType(nextType);
    if (nextType === "LUBRICANT_BULK") {
      setDispatchMode("IMMEDIATE_VOUCHER");
      setUnitOfMeasure("GLL");
      setTaxAffectation("20");
    } else if (nextType === "SERVICE") {
      setDispatchMode("RESERVE_ON_APPROVE");
      setUnitOfMeasure("ZZ");
      setTaxAffectation("10");
      setInitialQty("0");
    } else {
      setDispatchMode("RESERVE_ON_APPROVE");
      setUnitOfMeasure("NIU");
      setTaxAffectation("10");
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductError(null);

    const cleanSku = sku.trim().toUpperCase();
    const cleanName = name.trim();
    const parsedPrice = Number(salePrice);
    const parsedCost = unitCost.trim() === "" ? 0 : Number(unitCost);
    const parsedInitial = itemType === "SERVICE" ? 999 : Number(initialQty || 0);

    if (cleanSku.length < 3) {
      setProductError("Ingresa un código SKU válido (mínimo 3 caracteres).");
      return;
    }
    if (cleanName.length < 3) {
      setProductError("Ingresa el nombre o descripción del producto/servicio.");
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setProductError("El precio de venta debe ser un número mayor o igual a 0.");
      return;
    }
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setProductError("El costo unitario debe ser un número mayor o igual a 0.");
      return;
    }

    if (productModalMode === "create") {
      if (catalog.some((i) => i.sku.toUpperCase() === cleanSku)) {
        setProductError(`Ya existe un producto registrado con el SKU "${cleanSku}".`);
        return;
      }
      if (itemType !== "SERVICE" && (Number.isNaN(parsedInitial) || parsedInitial < 0)) {
        setProductError("El stock inicial no puede ser negativo.");
        return;
      }

      const specsRecord: Record<string, string> = {};
      specRows.forEach((r) => {
        if (r.key.trim() && r.value.trim()) specsRecord[r.key.trim()] = r.value.trim();
      });

      const newItem: OmniboxItem = {
        catalog_item_id: `item-${Date.now()}`,
        sku: cleanSku,
        oem_code: oemCode.trim() ? oemCode.trim().toUpperCase() : null,
        name: cleanName,
        item_type: itemType,
        workshop_dispatch_mode: dispatchMode,
        unit_of_measure: unitOfMeasure,
        brand: brand.trim() || undefined,
        image_url: imageUrl.trim() || undefined,
        size_spec: sizeSpec.trim() || undefined,
        color: color.trim() || undefined,
        specs: Object.keys(specsRecord).length > 0 ? specsRecord : undefined,
        unit_cost: parsedCost.toFixed(4),
        vehicle_fitment: vehicleFitment.trim() || undefined,
        shelf_location: shelfLocation.trim() ? shelfLocation.trim().toUpperCase() : null,
        sale_price: parsedPrice.toFixed(2),
        default_tax_affectation: taxAffectation,
        physical_qty: parsedInitial.toFixed(3),
        reserved_qty: "0.000",
        available_qty: parsedInitial.toFixed(3),
      };

      try {
        await createCatalogItemApi({
          branch_id: branchId,
          warehouse_id: warehouseId,
          sku: newItem.sku,
          oem_code: newItem.oem_code,
          name: newItem.name,
          item_type: newItem.item_type,
          workshop_dispatch_mode: dispatchMode,
          unit_of_measure: unitOfMeasure,
          default_tax_affectation: taxAffectation,
          unit_cost: parsedCost.toFixed(4),
          sale_price: newItem.sale_price,
          shelf_location: newItem.shelf_location,
          vehicle_fitment: vehicleFitment.trim(),
          initial_qty: parsedInitial.toFixed(3),
        });
      } catch {
        // Fallback local en vista previa
      }

      onCreateProduct(
        newItem,
        itemType === "SERVICE" ? 0 : parsedInitial,
        initialRef.trim() || "INV-INICIAL"
      );
      setToast({
        type: "ok",
        text: `Producto "${newItem.name}" (${newItem.sku}) registrado correctamente${
          itemType !== "SERVICE" && parsedInitial > 0
            ? ` con ingreso inicial de ${parsedInitial} en Kardex.`
            : "."
        }`,
      });
      setProductModalMode(null);
      return;
    }

    if (productModalMode === "edit" && editingItem) {
      const specsRecord: Record<string, string> = {};
      specRows.forEach((r) => {
        if (r.key.trim() && r.value.trim()) specsRecord[r.key.trim()] = r.value.trim();
      });

      const updatedItem: OmniboxItem = {
        ...editingItem,
        oem_code: oemCode.trim() ? oemCode.trim().toUpperCase() : null,
        name: cleanName,
        workshop_dispatch_mode: dispatchMode,
        unit_of_measure: unitOfMeasure,
        brand: brand.trim() || undefined,
        image_url: imageUrl.trim() || undefined,
        size_spec: sizeSpec.trim() || undefined,
        color: color.trim() || undefined,
        specs: Object.keys(specsRecord).length > 0 ? specsRecord : undefined,
        unit_cost: parsedCost.toFixed(4),
        vehicle_fitment: vehicleFitment.trim() || undefined,
        shelf_location: shelfLocation.trim() ? shelfLocation.trim().toUpperCase() : null,
        sale_price: parsedPrice.toFixed(2),
        default_tax_affectation: taxAffectation,
      };

      try {
        await updateCatalogItemApi(editingItem.catalog_item_id, {
          oem_code: updatedItem.oem_code,
          name: updatedItem.name,
          workshop_dispatch_mode: dispatchMode,
          unit_of_measure: unitOfMeasure,
          default_tax_affectation: taxAffectation,
          unit_cost: parsedCost.toFixed(4),
          sale_price: updatedItem.sale_price,
          shelf_location: updatedItem.shelf_location,
          vehicle_fitment: vehicleFitment.trim(),
        });
      } catch {
        // Fallback local en vista previa
      }

      onUpdateProduct(updatedItem);
      setToast({
        type: "ok",
        text: `Catálogo actualizado para "${updatedItem.name}" (${updatedItem.sku}).`,
      });
      setProductModalMode(null);
    }
  };

  const handleSubmitMovement = async (e: FormEvent) => {
    e.preventDefault();
    setMovError(null);

    const target = catalog.find((i) => i.catalog_item_id === movItemId);
    if (!target) {
      setMovError("Selecciona un producto físico del almacén.");
      return;
    }
    const parsedQty = Number(movQty);
    if (Number.isNaN(parsedQty) || parsedQty <= 0) {
      setMovError("La cantidad del movimiento debe ser mayor a 0.");
      return;
    }
    if (movRef.trim().length < 3) {
      setMovError("Ingresa una referencia (ej. Factura proveedor, OC o motivo de ajuste).");
      return;
    }

    const currentAvail = Number(target.available_qty);
    if (movType === "ADJUSTMENT_OUT" && parsedQty > currentAvail) {
      setMovError(
        `No puedes descontar ${parsedQty}: solo hay ${currentAvail.toFixed(1)} disponible(s) (el resto está reservado en OT).`
      );
      return;
    }

    try {
      await registerStockMovementApi({
        branch_id: branchId,
        warehouse_id: warehouseId,
        catalog_item_id: target.catalog_item_id,
        movement_type: movType,
        qty: parsedQty.toFixed(3),
        unit_cost: (movCost.trim() ? Number(movCost) : Number(target.unit_cost ?? 0)).toFixed(4),
        reference: movRef.trim(),
        notes: movNotes.trim(),
      });
    } catch {
      // Fallback local en vista previa
    }

    onRegisterMovement({
      catalogItemId: target.catalog_item_id,
      movementType: movType,
      qty: parsedQty,
      reference: movRef.trim(),
      notes: movNotes.trim(),
    });
    setToast({
      type: "ok",
      text: `Movimiento "${MOVEMENT_LABELS[movType].label}" registrado para ${target.sku} y anotado en el Historial Kardex.`,
    });
    setMovementModalOpen(false);
  };

  const filtered = catalog.filter((item) => {
    if (typeFilter !== "ALL" && item.item_type !== typeFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      (item.oem_code ?? "").toLowerCase().includes(q) ||
      (item.shelf_location ?? "").toLowerCase().includes(q) ||
      (item.vehicle_fitment ?? "").toLowerCase().includes(q)
    );
  });

  const filteredKardex = kardex.filter((entry) => {
    const q = kardexFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.itemName.toLowerCase().includes(q) ||
      entry.sku.toLowerCase().includes(q) ||
      entry.reference.toLowerCase().includes(q) ||
      entry.actor.toLowerCase().includes(q) ||
      MOVEMENT_LABELS[entry.movementType].label.toLowerCase().includes(q)
    );
  });

  const marginPercent =
    Number(salePrice) > 0 && Number(unitCost) > 0
      ? (((Number(salePrice) - Number(unitCost)) / Number(salePrice)) * 100).toFixed(1)
      : null;

  return (
    <section aria-label="Inventario Automotriz y Kardex Inmutable" className="pm-card">
      <div className="pm-card__header">
        <div>
          <h2 className="pm-card__title">Inventario Automotriz &amp; Kardex</h2>
          <p className="pm-card__subtitle">
            Catálogo de repuestos, lubricantes y servicios · Saldos auditables (Físico, Reservado en OT y Disponible POS)
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="pm-btn pm-btn--ghost pm-btn--sm"
            onClick={() => openMovementModal()}
          >
            <IconBoxes size={15} /> Ingreso / Ajuste Stock
          </button>
          <button
            type="button"
            className="pm-btn pm-btn--primary pm-btn--sm"
            onClick={openCreateProduct}
          >
            <IconPlus size={15} /> Nuevo Producto
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`pm-badge ${
            toast.type === "ok"
              ? "pm-badge--ok"
              : toast.type === "warn"
                ? "pm-badge--warn"
                : "pm-badge--error"
          }`}
          style={{
            display: "flex",
            justifyContent: "space-between",
            width: "100%",
            borderRadius: "9px",
            padding: "0.6rem 0.85rem",
            marginBottom: "1rem",
            whiteSpace: "normal",
          }}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            className="pm-btn pm-btn--ghost pm-btn--sm"
            onClick={() => setToast(null)}
          >
            Cerrar
          </button>
        </div>
      )}

      <div style={{ display: "flex", gap: "0.45rem", marginBottom: "1rem", flexWrap: "wrap" }}>
        <button
          type="button"
          className={`pm-btn pm-btn--sm ${subTab === "stock" ? "pm-btn--primary" : "pm-btn--ghost"}`}
          onClick={() => setSubTab("stock")}
        >
          Saldos de Stock ({catalog.length})
        </button>
        <button
          type="button"
          className={`pm-btn pm-btn--sm ${subTab === "kardex" ? "pm-btn--primary" : "pm-btn--ghost"}`}
          onClick={() => setSubTab("kardex")}
        >
          Historial Kardex ({kardex.length})
        </button>
      </div>

      {subTab === "stock" ? (
        <>
          <div
            style={{
              display: "flex",
              gap: "0.65rem",
              flexWrap: "wrap",
              marginBottom: "1rem",
            }}
          >
            <input
              type="search"
              className="pm-input"
              style={{ flex: 1, minWidth: "240px" }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar por SKU, código OEM, aplicación vehicular (Hilux 2KD, Navara) o anaquel..."
            />
            <select
              className="pm-select"
              style={{ width: "auto", minWidth: "190px" }}
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as "ALL" | "PART" | "LUBRICANT_BULK" | "SERVICE")
              }
            >
              <option value="ALL">Todos los tipos</option>
              <option value="PART">Repuestos (PART)</option>
              <option value="LUBRICANT_BULK">Lubricantes a Granel</option>
              <option value="SERVICE">Servicios de Taller</option>
            </select>
          </div>

          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>SKU / OEM</th>
                  <th>Descripción &amp; Aplicación</th>
                  <th>Anaquel</th>
                  <th>Flujo Taller</th>
                  <th>IGV</th>
                  <th>Físico</th>
                  <th>Reservado</th>
                  <th>Disponible</th>
                  <th>Precio</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const avail = Number(item.available_qty);
                  const badgeClass =
                    avail <= 0
                      ? "pm-badge--error"
                      : avail <= 3
                        ? "pm-badge--warn"
                        : "pm-badge--ok";

                  return (
                    <tr key={item.catalog_item_id}>
                      <td>
                        <strong className="tabular-nums">{item.sku}</strong>
                        {item.oem_code && (
                          <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                            OEM: {item.oem_code}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                          <ProductThumbnail item={item} size={38} />
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                              <strong>{item.name}</strong>
                              <span className="pm-badge pm-badge--neutral" style={{ fontSize: "0.68rem" }}>
                                {item.brand || "Sin marca"}
                              </span>
                            </div>
                            {item.vehicle_fitment && (
                              <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                                {item.vehicle_fitment}
                              </div>
                            )}
                            {(item.size_spec || item.color || item.specs) && (
                              <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap", marginTop: "0.2rem" }}>
                                {item.size_spec && (
                                  <span className="pm-badge pm-badge--info" style={{ fontSize: "0.68rem" }}>
                                    Medida: {item.size_spec}
                                  </span>
                                )}
                                {item.color && (
                                  <span className="pm-badge pm-badge--neutral" style={{ fontSize: "0.68rem" }}>
                                    Color: {item.color}
                                  </span>
                                )}
                                {item.specs &&
                                  Object.entries(item.specs).map(([k, v]) => (
                                    <span key={k} className="pm-badge pm-badge--neutral" style={{ fontSize: "0.68rem" }}>
                                      {k}: {v}
                                    </span>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--neutral">
                          {item.shelf_location ?? "—"}
                        </span>
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--brand">
                          {item.workshop_dispatch_mode === "IMMEDIATE_VOUCHER"
                            ? "Vale Inmediato"
                            : "Reserva en OT"}
                        </span>
                      </td>
                      <td>
                        <span className="pm-badge pm-badge--neutral">
                          {item.default_tax_affectation === "20"
                            ? "Amazonía 20"
                            : item.default_tax_affectation === "30"
                              ? "Inafecto 30"
                              : "Gravado 10"}
                        </span>
                      </td>
                      <td className="tabular-nums">
                        {item.item_type === "SERVICE"
                          ? "—"
                          : `${Number(item.physical_qty).toFixed(1)} ${formatUnitLabel(item.unit_of_measure)}`}
                      </td>
                      <td className="tabular-nums">
                        {item.item_type === "SERVICE" ? "—" : Number(item.reserved_qty).toFixed(1)}
                      </td>
                      <td>
                        <span className={`pm-badge tabular-nums ${badgeClass}`}>
                          {item.item_type === "SERVICE"
                            ? "∞ Srv"
                            : `${avail.toFixed(1)} ${formatUnitLabel(item.unit_of_measure)}`}
                        </span>
                      </td>
                      <td className="tabular-nums" style={{ fontWeight: 700 }}>
                        S/ {Number(item.sale_price).toFixed(2)}
                        <span style={{ fontSize: "0.72rem", fontWeight: 500, color: "var(--pm-text-muted)" }}>
                          {" "}/ {formatUnitLabel(item.unit_of_measure)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "0.3rem", flexWrap: "nowrap" }}>
                          <button
                            type="button"
                            className="pm-btn pm-btn--ghost pm-btn--sm"
                            onClick={() => openEditProduct(item)}
                            title="Editar producto"
                          >
                            <IconEdit size={13} />
                          </button>
                          {item.item_type !== "SERVICE" && (
                            <button
                              type="button"
                              className="pm-btn pm-btn--ghost pm-btn--sm"
                              onClick={() => openMovementModal(item)}
                              title="Registrar compra o ajuste de stock"
                            >
                              ± Stock
                            </button>
                          )}
                          <button
                            type="button"
                            className="pm-btn pm-btn--ghost pm-btn--sm"
                            disabled={item.item_type !== "SERVICE" && avail <= 0}
                            onClick={() => onAddToPos(item)}
                          >
                            + POS
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div
            style={{
              padding: "0.75rem 0.9rem",
              borderRadius: "10px",
              background: "var(--pm-surface-alt)",
              border: "1px solid var(--pm-border-subtle)",
              marginBottom: "0.9rem",
              fontSize: "0.84rem",
              color: "var(--pm-text-muted)",
            }}
          >
            <strong style={{ color: "var(--pm-text)" }}>¿Qué es el Historial Kardex?</strong>{" "}
            Es el libro histórico e inmutable de todas las entradas y salidas del almacén (compras,
            ventas POS, reservas de OT, vales de lubricantes y ajustes). Ningún movimiento se borra:
            siempre queda el saldo anterior, el cambio exacto y quién lo registró.
          </div>

          <div style={{ marginBottom: "0.9rem" }}>
            <input
              type="search"
              className="pm-input"
              value={kardexFilter}
              onChange={(e) => setKardexFilter(e.target.value)}
              placeholder="Filtrar movimientos por SKU, producto, factura/OT o usuario..."
            />
          </div>

          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Tipo de Movimiento</th>
                  <th>Producto</th>
                  <th>Cambio</th>
                  <th>Saldo Ant. → Nuevo</th>
                  <th>Documento / Ref.</th>
                  <th>Responsable</th>
                </tr>
              </thead>
              <tbody>
                {filteredKardex.map((entry) => {
                  const meta = MOVEMENT_LABELS[entry.movementType];
                  return (
                    <tr key={entry.id}>
                      <td className="tabular-nums">{entry.createdAt}</td>
                      <td>
                        <span className={`pm-badge ${meta.badge}`}>{meta.label}</span>
                      </td>
                      <td>
                        <strong>{entry.itemName}</strong>
                        <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                          {entry.sku}
                        </div>
                      </td>
                      <td className="tabular-nums" style={{ fontWeight: 700 }}>
                        {entry.qtyDelta}
                      </td>
                      <td className="tabular-nums">
                        {entry.balanceBefore} → <strong>{entry.balanceAfter}</strong>
                      </td>
                      <td>{entry.reference}</td>
                      <td>@{entry.actor}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modal Nuevo / Editar Producto */}
      {productModalMode && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={productModalMode === "create" ? "Registrar nuevo producto" : "Editar producto"}
          onClick={() => setProductModalMode(null)}
        >
          <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">
                  {productModalMode === "create"
                    ? "Registrar Nuevo Producto / Servicio"
                    : `Editar Producto: ${editingItem?.sku}`}
                </h2>
                <p className="pm-card__subtitle">
                  Configura código OEM, ubicación física, afectación SUNAT (IGV/Amazonía) y flujo de taller
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProduct} noValidate>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Código SKU *</label>
                  <input
                    className="pm-input"
                    disabled={productModalMode === "edit"}
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="ej. REP-HILUX-025"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">Código OEM / Fabricante</label>
                  <input
                    className="pm-input"
                    value={oemCode}
                    onChange={(e) => setOemCode(e.target.value)}
                    placeholder="ej. 90915-YZZD2"
                  />
                </div>
              </div>

              <div className="pm-field">
                <label className="pm-label">Descripción del Producto / Servicio *</label>
                <input
                  className="pm-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ej. Filtro de Combustible Toyota Hilux 1GD / 2GD Original"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Tipo de Ítem</label>
                  <select
                    className="pm-select"
                    disabled={productModalMode === "edit"}
                    value={itemType}
                    onChange={(e) =>
                      handleItemTypeChange(
                        e.target.value as "PART" | "LUBRICANT_BULK" | "SERVICE"
                      )
                    }
                  >
                    <option value="PART">Repuesto (PART)</option>
                    <option value="LUBRICANT_BULK">Lubricante a Granel</option>
                    <option value="SERVICE">Servicio / Mano de Obra</option>
                  </select>
                </div>

                <div className="pm-field">
                  <label className="pm-label">Unidad SUNAT</label>
                  <select
                    className="pm-select"
                    value={unitOfMeasure}
                    onChange={(e) => setUnitOfMeasure(e.target.value)}
                  >
                    <option value="NIU">NIU — Unidad</option>
                    <option value="GLL">GLL — Galón</option>
                    <option value="LTR">LTR — Litro</option>
                    <option value="KIT">KIT — Kit</option>
                    <option value="JGO">JGO — Juego</option>
                    <option value="BX">BX — Caja</option>
                    <option value="ZZ">ZZ — Servicio</option>
                  </select>
                </div>

                <div className="pm-field">
                  <label className="pm-label">Afectación IGV</label>
                  <select
                    className="pm-select"
                    value={taxAffectation}
                    onChange={(e) => setTaxAffectation(e.target.value as "10" | "20" | "30")}
                  >
                    <option value="10">Gravado 18% (10)</option>
                    <option value="20">Exonerado Amazonía (20)</option>
                    <option value="30">Inafecto (30)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Flujo de Despacho en Taller</label>
                  <select
                    className="pm-select"
                    value={dispatchMode}
                    onChange={(e) =>
                      setDispatchMode(
                        e.target.value as "RESERVE_ON_APPROVE" | "IMMEDIATE_VOUCHER"
                      )
                    }
                  >
                    <option value="RESERVE_ON_APPROVE">
                      Reserva al aprobar OT (Repuestos)
                    </option>
                    <option value="IMMEDIATE_VOUCHER">
                      Vale de Consumo Inmediato (Lubricantes/Insumos)
                    </option>
                  </select>
                </div>

                <div className="pm-field">
                  <label className="pm-label">Ubicación / Anaquel</label>
                  <input
                    className="pm-input"
                    value={shelfLocation}
                    onChange={(e) => setShelfLocation(e.target.value)}
                    placeholder="ej. A-02-04 o CIL-03"
                  />
                </div>
              </div>

              <div className="pm-field">
                <label className="pm-label">Aplicación Vehicular / Compatibilidad</label>
                <input
                  className="pm-input"
                  value={vehicleFitment}
                  onChange={(e) => setVehicleFitment(e.target.value)}
                  placeholder="ej. Toyota Hilux 2KD / 1KD / Fortuner 2015-2024"
                />
              </div>

              {/* Marca, Medida, Color e Imagen */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.65rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Marca (opcional)</label>
                  <input
                    className="pm-input"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="ej. Toyota, Mobil, Sin marca"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">Tamaño / Medida (opcional)</label>
                  <input
                    className="pm-input"
                    value={sizeSpec}
                    onChange={(e) => setSizeSpec(e.target.value)}
                    placeholder="ej. 102mm, 1 Galón, 275mm"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">Color (opcional)</label>
                  <input
                    className="pm-input"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="ej. Rojo, Ámbar, Negro"
                  />
                </div>
              </div>

              <div className="pm-field">
                <label className="pm-label">
                  Imagen del Producto (URL o subir archivo JPG/PNG/WebP — máx. 5 MB, optimizado automático a WebP)
                </label>
                <div style={{ display: "flex", gap: "0.55rem", alignItems: "center", flexWrap: "wrap" }}>
                  <ProductThumbnail
                    item={{ name: name || "Producto", item_type: itemType, image_url: imageUrl || undefined }}
                    size={40}
                  />
                  <input
                    className="pm-input"
                    value={imageUrl.startsWith("data:image/") ? "(Imagen subida y optimizada en WebP)" : imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      setImageStatus(null);
                    }}
                    placeholder="https://... o sube una foto desde tu PC"
                    style={{ flex: "1 1 200px" }}
                  />
                  <label className="pm-btn pm-btn--ghost pm-btn--sm" style={{ cursor: "pointer", margin: 0 }}>
                    Subir foto
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: "none" }}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        try {
                          const res = await optimizeProductImage(file);
                          setImageUrl(res.dataUrl);
                          setImageStatus({
                            type: "ok",
                            text: `Optimizado a WebP (${res.width}×${res.height}px): ${res.originalKb} KB → ${res.optimizedKb} KB`,
                          });
                        } catch (err) {
                          setImageStatus({
                            type: "error",
                            text: err instanceof Error ? err.message : "Error al procesar la imagen.",
                          });
                        }
                      }}
                    />
                  </label>
                  {imageUrl && (
                    <button
                      type="button"
                      className="pm-btn pm-btn--ghost pm-btn--sm"
                      onClick={() => {
                        setImageUrl("");
                        setImageStatus(null);
                      }}
                    >
                      Quitar
                    </button>
                  )}
                </div>
                {imageStatus && (
                  <div
                    className={`pm-badge ${imageStatus.type === "ok" ? "pm-badge--ok" : "pm-badge--error"}`}
                    style={{ marginTop: "0.35rem", display: "inline-flex" }}
                  >
                    {imageStatus.text}
                  </div>
                )}
              </div>

              {/* Especificaciones técnicas dinámicas */}
              <div
                style={{
                  padding: "0.7rem",
                  borderRadius: "9px",
                  border: "1px solid var(--pm-border-subtle)",
                  background: "var(--pm-bg)",
                  marginBottom: "0.85rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.45rem" }}>
                  <span className="pm-label" style={{ margin: 0 }}>
                    Especificaciones Técnicas (opcional — ej. Viscosidad, Rosca, Material)
                  </span>
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost pm-btn--sm"
                    onClick={() => setSpecRows((prev) => [...prev, { key: "", value: "" }])}
                  >
                    + Agregar Especificación
                  </button>
                </div>
                {specRows.length === 0 ? (
                  <div style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>
                    Sin especificaciones adicionales. Haz clic en &ldquo;+ Agregar Especificación&rdquo; si deseas detallar rosca, norma API, voltaje, etc.
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: "0.4rem" }}>
                    {specRows.map((row, idx) => (
                      <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "0.4rem" }}>
                        <input
                          className="pm-input"
                          placeholder="Atributo (ej. Viscosidad)"
                          value={row.key}
                          onChange={(e) =>
                            setSpecRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                            )
                          }
                        />
                        <input
                          className="pm-input"
                          placeholder="Valor (ej. 15W40 CI-4)"
                          value={row.value}
                          onChange={(e) =>
                            setSpecRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                            )
                          }
                        />
                        <button
                          type="button"
                          className="pm-btn pm-btn--ghost pm-btn--icon"
                          onClick={() => setSpecRows((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <IconTrash size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Costo Unitario (S/)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="pm-input tabular-nums"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">
                    Precio de Venta (S/) *{" "}
                    {marginPercent && (
                      <span style={{ color: "var(--pm-status-ok)", fontWeight: 600 }}>
                        · Margen {marginPercent}%
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="pm-input tabular-nums"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>

              {productModalMode === "create" && itemType !== "SERVICE" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "0.75rem",
                    padding: "0.75rem",
                    borderRadius: "9px",
                    background: "var(--pm-bg)",
                    border: "1px solid var(--pm-border-subtle)",
                    marginBottom: "0.9rem",
                  }}
                >
                  <div className="pm-field" style={{ marginBottom: 0 }}>
                    <label className="pm-label">Stock Inicial en Almacén</label>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      className="pm-input tabular-nums"
                      value={initialQty}
                      onChange={(e) => setInitialQty(e.target.value)}
                    />
                  </div>
                  <div className="pm-field" style={{ marginBottom: 0 }}>
                    <label className="pm-label">Documento de Ingreso (Kardex)</label>
                    <input
                      className="pm-input"
                      value={initialRef}
                      onChange={(e) => setInitialRef(e.target.value)}
                      placeholder="ej. OC-2026-0061 o INV-INICIAL"
                    />
                  </div>
                </div>
              )}

              {productError && (
                <div
                  className="pm-badge pm-badge--error"
                  style={{
                    display: "flex",
                    width: "100%",
                    borderRadius: "8px",
                    padding: "0.55rem 0.75rem",
                    marginBottom: "0.9rem",
                    whiteSpace: "normal",
                  }}
                >
                  {productError}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setProductModalMode(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="pm-btn pm-btn--primary">
                  {productModalMode === "create" ? "Registrar Producto" : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ingreso / Ajuste de Stock (Kardex Inmutable) */}
      {movementModalOpen && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar ingreso o ajuste de stock"
          onClick={() => setMovementModalOpen(false)}
        >
          <div
            className="pm-modal"
            style={{ width: "min(520px, 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">Ingreso de Compra o Ajuste de Stock</h2>
                <p className="pm-card__subtitle">
                  Toda variación de stock queda registrada de forma inmutable en el Historial Kardex
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitMovement} noValidate>
              <div className="pm-field">
                <label className="pm-label">Producto *</label>
                <select
                  className="pm-select"
                  value={movItemId}
                  onChange={(e) => setMovItemId(e.target.value)}
                >
                  {catalog
                    .filter((i) => i.item_type !== "SERVICE")
                    .map((i) => (
                      <option key={i.catalog_item_id} value={i.catalog_item_id}>
                        {i.sku} — {i.name} (Disp: {Number(i.available_qty).toFixed(1)})
                      </option>
                    ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Tipo de Movimiento *</label>
                  <select
                    className="pm-select"
                    value={movType}
                    onChange={(e) => setMovType(e.target.value as ManualMovementType)}
                  >
                    <option value="PURCHASE_IN">Ingreso por Compra (+)</option>
                    <option value="DIRECT_PURCHASE_IN">Compra Directa para OT (+)</option>
                    <option value="ADJUSTMENT_IN">Ajuste de Inventario Positivo (+)</option>
                    <option value="ADJUSTMENT_OUT">Ajuste / Merma Negativa (−)</option>
                  </select>
                </div>

                <div className="pm-field">
                  <label className="pm-label">Cantidad *</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    className="pm-input tabular-nums"
                    value={movQty}
                    onChange={(e) => setMovQty(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Documento / Referencia *</label>
                  <input
                    className="pm-input"
                    value={movRef}
                    onChange={(e) => setMovRef(e.target.value)}
                    placeholder="ej. F002-001420 / OC-2026-0061"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">Costo Unitario (S/)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="pm-input tabular-nums"
                    value={movCost}
                    onChange={(e) => setMovCost(e.target.value)}
                    placeholder="Opcional"
                  />
                </div>
              </div>

              <div className="pm-field">
                <label className="pm-label">Observación / Motivo</label>
                <input
                  className="pm-input"
                  value={movNotes}
                  onChange={(e) => setMovNotes(e.target.value)}
                  placeholder="ej. Reposición de cilindro 15W40 o conteo físico mensual"
                />
              </div>

              {movError && (
                <div
                  className="pm-badge pm-badge--error"
                  style={{
                    display: "flex",
                    width: "100%",
                    borderRadius: "8px",
                    padding: "0.55rem 0.75rem",
                    marginBottom: "0.9rem",
                    whiteSpace: "normal",
                  }}
                >
                  {movError}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setMovementModalOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="pm-btn pm-btn--primary">
                  Registrar en Kardex
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
