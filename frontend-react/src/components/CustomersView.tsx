import { useState } from "react";
import {
  CUSTOMER_TIER_CONFIG,
  CustomerProfile,
  CustomerTier,
  CustomerVehicle,
} from "../data/demoData";
import { IconPlus, IconPos, IconUsers } from "./Icons";

interface CustomersViewProps {
  customers: CustomerProfile[];
  onAddCustomer: (customer: CustomerProfile) => void;
  onUpdateCustomer: (customer: CustomerProfile) => void;
  onSelectForPos: (customer: CustomerProfile) => void;
}

export function CustomersView({
  customers,
  onAddCustomer,
  onUpdateCustomer,
  onSelectForPos,
}: CustomersViewProps) {
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | CustomerTier>("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [vehicleModalCustomerId, setVehicleModalCustomerId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create customer form state
  const [docType, setDocType] = useState<"DNI" | "RUC">("DNI");
  const [docNumber, setDocNumber] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [tier, setTier] = useState<CustomerTier>("FREQUENT");
  const [discountPercent, setDiscountPercent] = useState<number>(5);
  const [notes, setNotes] = useState("");
  const [initialPlate, setInitialPlate] = useState("");
  const [initialModel, setInitialModel] = useState("");

  // Add vehicle form state
  const [vehPlate, setVehPlate] = useState("");
  const [vehModel, setVehModel] = useState("");
  const [vehYear, setVehYear] = useState("2022");
  const [vehMileage, setVehMileage] = useState("0");

  const filtered = customers.filter((c) => {
    if (tierFilter !== "ALL" && c.tier !== tierFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.docNumber.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.vehicles.some(
        (v) => v.plate.toLowerCase().includes(q) || v.brandModel.toLowerCase().includes(q)
      )
    );
  });

  const totalVehicles = customers.reduce((sum, c) => sum + c.vehicles.length, 0);
  const discountedCount = customers.filter((c) => c.discountPercent > 0).length;
  const totalSpentAll = customers.reduce((sum, c) => sum + c.totalSpent, 0);

  const handleTierChange = (nextTier: CustomerTier) => {
    setTier(nextTier);
    setDiscountPercent(CUSTOMER_TIER_CONFIG[nextTier].defaultDiscount);
  };

  const handleCreateCustomer = () => {
    const cleanDoc = docNumber.trim();
    const cleanName = name.trim().toUpperCase();
    if (!cleanDoc || !cleanName) return;

    const vehicles: CustomerVehicle[] =
      initialPlate.trim() && initialModel.trim()
        ? [
            {
              id: `veh-${Date.now()}`,
              plate: initialPlate.trim().toUpperCase(),
              brandModel: initialModel.trim(),
              year: new Date().getFullYear(),
              mileageKm: 0,
              lastOilChange: "Sin registro",
            },
          ]
        : [];

    const newCustomer: CustomerProfile = {
      id: `cust-${Date.now()}`,
      docType,
      docNumber: cleanDoc,
      name: cleanName,
      phone: phone.trim() || "—",
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      tier,
      discountPercent: Math.max(0, Math.min(25, Number(discountPercent) || 0)),
      purchasesCount: 0,
      totalSpent: 0,
      lastVisit: "Nuevo",
      notes: notes.trim() || undefined,
      vehicles,
    };

    onAddCustomer(newCustomer);
    setShowCreateModal(false);
    setDocNumber("");
    setName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setTier("FREQUENT");
    setDiscountPercent(5);
    setNotes("");
    setInitialPlate("");
    setInitialModel("");
    setFeedback(`Cliente ${newCustomer.name} registrado con ${newCustomer.discountPercent}% de descuento.`);
  };

  const handleQuickTierUpdate = (customer: CustomerProfile, nextTier: CustomerTier) => {
    const nextDiscount = CUSTOMER_TIER_CONFIG[nextTier].defaultDiscount;
    onUpdateCustomer({
      ...customer,
      tier: nextTier,
      discountPercent: nextDiscount,
    });
    setFeedback(
      `Nivel de ${customer.name} actualizado a ${CUSTOMER_TIER_CONFIG[nextTier].label} (${nextDiscount}% desc.).`
    );
  };

  const handleAddVehicle = () => {
    if (!vehicleModalCustomerId || !vehPlate.trim() || !vehModel.trim()) return;
    const target = customers.find((c) => c.id === vehicleModalCustomerId);
    if (!target) return;

    const newVeh: CustomerVehicle = {
      id: `veh-${Date.now()}`,
      plate: vehPlate.trim().toUpperCase(),
      brandModel: vehModel.trim(),
      year: Number(vehYear) || new Date().getFullYear(),
      mileageKm: Math.max(0, Number(vehMileage) || 0),
      lastOilChange: "Sin registro",
    };

    onUpdateCustomer({
      ...target,
      vehicles: [...target.vehicles, newVeh],
    });
    setVehicleModalCustomerId(null);
    setVehPlate("");
    setVehModel("");
    setVehYear("2022");
    setVehMileage("0");
    setFeedback(`Vehículo ${newVeh.plate} agregado a ${target.name}.`);
  };

  return (
    <section aria-label="Gestión de Clientes y Vehículos" style={{ display: "grid", gap: "1rem" }}>
      {/* KPIs */}
      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Clientes Registrados</span>
            <IconUsers size={16} />
          </div>
          <div className="pm-kpi__value tabular-nums">{customers.length}</div>
          <span className="pm-badge pm-badge--info">Personas, empresas y talleres</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Con Descuento Activo</span>
          </div>
          <div className="pm-kpi__value tabular-nums">{discountedCount}</div>
          <span className="pm-badge pm-badge--ok">Frecuentes, aliados y flotas</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Vehículos / Placas</span>
          </div>
          <div className="pm-kpi__value tabular-nums">{totalVehicles}</div>
          <span className="pm-badge pm-badge--neutral">Vinculados a clientes</span>
        </div>

        <div className="pm-kpi">
          <div className="pm-kpi__label">
            <span>Facturación Acumulada</span>
          </div>
          <div className="pm-kpi__value tabular-nums">S/ {totalSpentAll.toFixed(2)}</div>
          <span className="pm-badge pm-badge--ok">Historial de cartera</span>
        </div>
      </div>

      {/* Directorio */}
      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Directorio de Clientes, Flotas y Descuentos</h2>
            <p className="pm-card__subtitle">
              Administra clientes frecuentes, talleres aliados y vehículos para aplicar descuentos automáticos en POS.
            </p>
          </div>
          <button
            type="button"
            className="pm-btn pm-btn--primary"
            onClick={() => setShowCreateModal(true)}
          >
            <IconPlus size={15} /> Nuevo Cliente
          </button>
        </div>

        {feedback && (
          <div
            className="pm-badge pm-badge--ok"
            style={{
              display: "flex",
              justifyContent: "space-between",
              width: "100%",
              padding: "0.55rem 0.75rem",
              borderRadius: "8px",
              marginBottom: "0.75rem",
            }}
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              style={{
                background: "transparent",
                border: "none",
                color: "inherit",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Filtros */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.6rem",
            marginBottom: "0.9rem",
            alignItems: "center",
          }}
        >
          <input
            type="text"
            className="pm-input"
            placeholder="Buscar por DNI, RUC, nombre, teléfono o placa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: "1 1 260px" }}
          />
          <select
            className="pm-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as "ALL" | CustomerTier)}
            style={{ width: "210px" }}
          >
            <option value="ALL">Todos los niveles</option>
            <option value="FREQUENT">Cliente Frecuente (5%)</option>
            <option value="WORKSHOP_ALLY">Taller Aliado (10%)</option>
            <option value="CORPORATE_FLEET">Flota Corporativa (12%)</option>
            <option value="STANDARD">Estándar (0%)</option>
          </select>
        </div>

        {/* Tabla */}
        <div className="pm-table-wrap">
          <table className="pm-table">
            <thead>
              <tr>
                <th>Cliente / Documento</th>
                <th>Nivel y Descuento</th>
                <th>Vehículos (Placas)</th>
                <th>Compras</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const tierInfo = CUSTOMER_TIER_CONFIG[c.tier];
                return (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{c.name}</div>
                      <div style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>
                        {c.docType} {c.docNumber} · Tel: {c.phone}
                      </div>
                      {c.notes && (
                        <div style={{ fontSize: "0.73rem", color: "var(--pm-text-muted)", marginTop: "0.15rem" }}>
                          {c.notes}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", alignItems: "flex-start" }}>
                        <span className={`pm-badge ${tierInfo.badgeClass}`}>
                          {tierInfo.label} · {c.discountPercent}% desc.
                        </span>
                        <select
                          aria-label={`Cambiar nivel de ${c.name}`}
                          className="pm-select"
                          value={c.tier}
                          onChange={(e) => handleQuickTierUpdate(c, e.target.value as CustomerTier)}
                          style={{ fontSize: "0.74rem", padding: "0.2rem 0.4rem", width: "175px" }}
                        >
                          <option value="STANDARD">Estándar (0%)</option>
                          <option value="FREQUENT">Frecuente (5%)</option>
                          <option value="WORKSHOP_ALLY">Taller Aliado (10%)</option>
                          <option value="CORPORATE_FLEET">Flota Corporativa (12%)</option>
                        </select>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", alignItems: "center" }}>
                        {c.vehicles.length === 0 ? (
                          <span style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>Sin vehículos</span>
                        ) : (
                          c.vehicles.map((v) => (
                            <span
                              key={v.id}
                              className="pm-badge pm-badge--neutral"
                              title={`${v.brandModel} (${v.year}) · ${v.mileageKm.toLocaleString()} km`}
                            >
                              {v.plate} · {v.brandModel}
                            </span>
                          ))
                        )}
                        <button
                          type="button"
                          className="pm-btn pm-btn--ghost pm-btn--sm"
                          onClick={() => setVehicleModalCustomerId(c.id)}
                          title="Agregar vehículo a este cliente"
                        >
                          + Placa
                        </button>
                      </div>
                    </td>
                    <td className="tabular-nums">
                      <div style={{ fontWeight: 700 }}>S/ {c.totalSpent.toFixed(2)}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--pm-text-muted)" }}>
                        {c.purchasesCount} compra(s) · {c.lastVisit}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="pm-btn pm-btn--primary pm-btn--sm"
                        onClick={() => onSelectForPos(c)}
                      >
                        <IconPos size={14} /> Vender en POS
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "1.5rem", color: "var(--pm-text-muted)" }}>
                    No se encontraron clientes con ese criterio.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nuevo Cliente */}
      {showCreateModal && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar nuevo cliente"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="pm-modal"
            style={{ maxWidth: "560px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-modal__header">
              <div>
                <h3 className="pm-card__title">Registrar Nuevo Cliente</h3>
                <p className="pm-card__subtitle">
                  Asigna su nivel de fidelización para aplicar descuentos automáticos en caja.
                </p>
              </div>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setShowCreateModal(false)}
              >
                Cerrar
              </button>
            </div>

            <div style={{ display: "grid", gap: "0.75rem", padding: "1rem 1.2rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Tipo Doc.</label>
                  <select
                    className="pm-select"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as "DNI" | "RUC")}
                  >
                    <option value="DNI">DNI</option>
                    <option value="RUC">RUC</option>
                  </select>
                </div>
                <div>
                  <label className="pm-label">Número de {docType}</label>
                  <input
                    type="text"
                    className="pm-input"
                    placeholder={docType === "RUC" ? "20601234567" : "45821930"}
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="pm-label">Nombre Completo o Razón Social</label>
                <input
                  type="text"
                  className="pm-input"
                  placeholder="Ej. TRANSPORTES MADRE DE DIOS S.A.C."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    className="pm-input"
                    placeholder="982 000 000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Correo (opcional)</label>
                  <input
                    type="email"
                    className="pm-input"
                    placeholder="cliente@correo.pe"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Nivel de Cliente</label>
                  <select
                    className="pm-select"
                    value={tier}
                    onChange={(e) => handleTierChange(e.target.value as CustomerTier)}
                  >
                    <option value="STANDARD">Estándar (0%)</option>
                    <option value="FREQUENT">Cliente Frecuente (5%)</option>
                    <option value="WORKSHOP_ALLY">Taller Aliado (10%)</option>
                    <option value="CORPORATE_FLEET">Flota Corporativa (12%)</option>
                  </select>
                </div>
                <div>
                  <label className="pm-label">Descuento (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    className="pm-input tabular-nums"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Placa (opcional)</label>
                  <input
                    type="text"
                    className="pm-input"
                    placeholder="X3K-842"
                    value={initialPlate}
                    onChange={(e) => setInitialPlate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Vehículo (opcional)</label>
                  <input
                    type="text"
                    className="pm-input"
                    placeholder="Toyota Hilux 2KD 4x4"
                    value={initialModel}
                    onChange={(e) => setInitialModel(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="pm-label">Notas / Preferencias</label>
                <input
                  type="text"
                  className="pm-input"
                  placeholder="Ej. Usa aceite 15W40 a granel, paga con Yape..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.4rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pm-btn pm-btn--primary"
                  disabled={!docNumber.trim() || !name.trim()}
                  onClick={handleCreateCustomer}
                >
                  Guardar Cliente
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Agregar Vehículo */}
      {vehicleModalCustomerId && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Agregar vehículo"
          onClick={() => setVehicleModalCustomerId(null)}
        >
          <div
            className="pm-modal"
            style={{ maxWidth: "420px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-modal__header">
              <h3 className="pm-card__title">Agregar Vehículo / Placa</h3>
              <button
                type="button"
                className="pm-btn pm-btn--ghost pm-btn--sm"
                onClick={() => setVehicleModalCustomerId(null)}
              >
                Cerrar
              </button>
            </div>
            <div style={{ display: "grid", gap: "0.75rem", padding: "1rem 1.2rem" }}>
              <div>
                <label className="pm-label">Placa</label>
                <input
                  type="text"
                  className="pm-input"
                  placeholder="X5P-221"
                  value={vehPlate}
                  onChange={(e) => setVehPlate(e.target.value)}
                />
              </div>
              <div>
                <label className="pm-label">Marca y Modelo</label>
                <input
                  type="text"
                  className="pm-input"
                  placeholder="Toyota Hilux Revo 2022"
                  value={vehModel}
                  onChange={(e) => setVehModel(e.target.value)}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                <div>
                  <label className="pm-label">Año</label>
                  <input
                    type="number"
                    className="pm-input"
                    value={vehYear}
                    onChange={(e) => setVehYear(e.target.value)}
                  />
                </div>
                <div>
                  <label className="pm-label">Kilometraje actual</label>
                  <input
                    type="number"
                    className="pm-input"
                    value={vehMileage}
                    onChange={(e) => setVehMileage(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setVehicleModalCustomerId(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pm-btn pm-btn--primary"
                  disabled={!vehPlate.trim() || !vehModel.trim()}
                  onClick={handleAddVehicle}
                >
                  Guardar Vehículo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
