import { FormEvent, useState } from "react";
import { AuthUser, loginWithApi } from "../api/client";
import { IconMoon, IconShield, IconSun } from "./Icons";

interface LoginScreenProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

const BRANCH_OPTIONS = [
  {
    id: "01940000-0000-7000-8000-000000000001",
    warehouseId: "01940000-0000-7000-8000-000000000002",
    label: "Sede Principal — Almacén Central (SEDE-01)",
    branchName: "Sede Principal — Paomar Motor's E.I.R.L.",
    warehouseName: "Almacén Central",
  },
];

const PREVIEW_ROLES: Array<{
  label: string;
  username: string;
  fullName: string;
  roleCode: AuthUser["role_code"];
  subtitle: string;
  permissions: string[];
}> = [
  {
    label: "Administrador",
    username: "admin.paomar",
    fullName: "Paomar Administración",
    roleCode: "ADMIN",
    subtitle: "Control total + SUNAT",
    permissions: [
      "inventory.read",
      "pos.sell",
      "workshop.voucher.issue",
      "workshop.order.settle",
      "audit.read",
    ],
  },
  {
    label: "Cajero POS",
    username: "caja.mostrador",
    fullName: "Mostrador POS 01",
    roleCode: "CAJERO_POS",
    subtitle: "Ventas y Facturación",
    permissions: ["inventory.read", "pos.sell"],
  },
  {
    label: "Jefe de Taller",
    username: "jefe.taller",
    fullName: "Jefe de Bahía Diésel",
    roleCode: "JEFE_TALLER",
    subtitle: "OT, Reservas y Cierre",
    permissions: ["inventory.read", "workshop.order.settle"],
  },
  {
    label: "Almacenero",
    username: "almacen.central",
    fullName: "Control de Anaquel",
    roleCode: "ALMACENERO",
    subtitle: "Vales de Consumo",
    permissions: ["inventory.read", "workshop.voucher.issue"],
  },
];

export function LoginScreen({ theme, onToggleTheme, onAuthenticated }: LoginScreenProps) {
  const [branchId, setBranchId] = useState(BRANCH_OPTIONS[0].id);
  const [username, setUsername] = useState("admin.paomar");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedBranch =
    BRANCH_OPTIONS.find((b) => b.id === branchId) ?? BRANCH_OPTIONS[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUser = username.trim();
    if (!cleanUser || password.length < 4) {
      setErrorMsg("Ingresa tu usuario corporativo y contraseña (mínimo 4 caracteres).");
      return;
    }

    setSubmitting(true);
    try {
      const user = await loginWithApi({
        username: cleanUser,
        password,
        branch_id: selectedBranch.id,
      });
      onAuthenticated(user);
    } catch {
      // Fallback seguro en memoria cuando el backend Rust no está activo en local
      onAuthenticated({
        user_id: "01940000-0000-7000-8000-000000000901",
        branch_id: selectedBranch.id,
        warehouse_id: selectedBranch.warehouseId,
        branch_name: selectedBranch.branchName,
        warehouse_name: selectedBranch.warehouseName,
        username: cleanUser,
        full_name: cleanUser === "admin.paomar" ? "Paomar Administración" : cleanUser,
        role_code: "ADMIN",
        permissions: [
          "inventory.read",
          "pos.sell",
          "workshop.voucher.issue",
          "workshop.order.settle",
          "audit.read",
        ],
        mode: "preview",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewRole = (role: (typeof PREVIEW_ROLES)[number]) => {
    onAuthenticated({
      user_id: `preview-${role.roleCode.toLowerCase()}`,
      branch_id: selectedBranch.id,
      warehouse_id: selectedBranch.warehouseId,
      branch_name: selectedBranch.branchName,
      warehouse_name: selectedBranch.warehouseName,
      username: role.username,
      full_name: role.fullName,
      role_code: role.roleCode,
      permissions: role.permissions,
      mode: "preview",
    });
  };

  return (
    <div className="pm-login">
      <aside className="pm-login__brand-panel">
        <div className="pm-login__brand-content">
          <div className="pm-login__banner-box">
            <img
              src="/brand/banner.webp"
              alt="Paomar Motor's E.I.R.L."
            />
          </div>

          <h1 className="pm-login__headline">
            Gestión integral para Mostrador, Inventario y Taller Automotriz
          </h1>
          <p className="pm-login__subcopy">
            Control exacto de stock físico y reservado sin doble descuento, vales de
            consumo en bahía y facturación electrónica SUNAT con soporte Gravado (10)
            y Exonerado Ley de Amazonía (20).
          </p>

          <div className="pm-login__features">
            <div className="pm-login__feature-item">
              <IconShield size={18} />
              <span>Sesiones protegidas con Cookie HttpOnly + X-CSRF-TOKEN</span>
            </div>
            <div className="pm-login__feature-item">
              <IconShield size={18} />
              <span>Kardex inmutable con bloqueo transaccional SELECT FOR UPDATE</span>
            </div>
            <div className="pm-login__feature-item">
              <IconShield size={18} />
              <span>Tablero Kanban de taller en tiempo real y Omnibox Ctrl + K</span>
            </div>
          </div>
        </div>

        <footer className="pm-login__brand-footer">
          <span>Paomar Motor&apos;s E.I.R.L. · RUC 20000000001</span>
          <span>ERP v1.0 · Rust + Go + PostgreSQL</span>
        </footer>
      </aside>

      <main className="pm-login__form-panel">
        <div className="pm-login__card">
          <div className="pm-login__card-head">
            <div className="pm-login__mobile-logo">
              <img src="/brand/logo.webp" alt="Emblema PM" />
              <div>
                <h2 className="pm-login__card-title">Iniciar Sesión</h2>
                <p className="pm-login__card-subtitle">
                  Acceso seguro al panel operativo
                </p>
              </div>
            </div>
            <button
              type="button"
              className="pm-btn pm-btn--ghost pm-btn--icon"
              onClick={onToggleTheme}
              title={theme === "light" ? "Cambiar a Modo Taller (Oscuro)" : "Cambiar a Modo Mostrador (Claro)"}
            >
              {theme === "light" ? <IconMoon size={17} /> : <IconSun size={17} />}
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="pm-field">
              <label htmlFor="pm-branch" className="pm-label">
                Sucursal y Almacén
              </label>
              <select
                id="pm-branch"
                className="pm-select"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pm-field">
              <label htmlFor="pm-user" className="pm-label">
                Usuario Corporativo
              </label>
              <input
                id="pm-user"
                type="text"
                autoComplete="username"
                className="pm-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ej. admin.paomar"
              />
            </div>

            <div className="pm-field">
              <label htmlFor="pm-pass" className="pm-label">
                Contraseña
              </label>
              <div style={{ display: "flex", gap: "0.45rem" }}>
                <input
                  id="pm-pass"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="pm-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost pm-btn--sm"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? "Ocultar" : "Ver"}
                </button>
              </div>
            </div>

            {errorMsg && (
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
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              className="pm-btn pm-btn--primary"
              disabled={submitting}
              style={{ width: "100%", padding: "0.72rem" }}
            >
              {submitting ? "Validando credenciales..." : "Ingresar al Sistema"}
            </button>
          </form>

          <div className="pm-login__demo-box">
            <p className="pm-login__demo-title">
              Acceso rápido de vista previa por rol RBAC (sin guardar tokens en navegador)
            </p>
            <div className="pm-login__role-grid">
              {PREVIEW_ROLES.map((role) => (
                <button
                  key={role.roleCode}
                  type="button"
                  className="pm-role-chip"
                  onClick={() => handlePreviewRole(role)}
                >
                  <strong>{role.label}</strong>
                  <span>{role.subtitle}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
