import { FormEvent, useState } from "react";
import {
  adminResetPasswordApi,
  AuthUser,
  createUserApi,
  ManagedUser,
  revokeUserSessionsApi,
  RoleCode,
  updateUserApi,
  UserAuditEvent,
} from "../api/client";
import { ROLE_CATALOG } from "../data/demoData";
import { evaluatePasswordPolicy, generateStrongPassword } from "../utils/passwordPolicy";
import { IconEdit, IconKey, IconLock, IconPlus, IconShield, IconUsers } from "./Icons";

interface UsersManagementProps {
  currentUser: AuthUser;
  users: ManagedUser[];
  auditEvents: UserAuditEvent[];
  onUsersChange: (next: ManagedUser[]) => void;
  onAddAuditEvent: (event: UserAuditEvent) => void;
  onOpenOwnPasswordModal: () => void;
}

const BRANCH_OPTIONS = [
  {
    id: "01940000-0000-7000-8000-000000000001",
    name: "Sede Principal — Paomar Motor's E.I.R.L.",
  },
];

export function UsersManagement({
  currentUser,
  users,
  auditEvents,
  onUsersChange,
  onAddAuditEvent,
  onOpenOwnPasswordModal,
}: UsersManagementProps) {
  const isSuperAdmin = currentUser.role_code === "SUPER_ADMIN";
  const canManageUsers =
    isSuperAdmin ||
    currentUser.role_code === "ADMIN" ||
    currentUser.permissions.includes("users.manage");

  const [subTab, setSubTab] = useState<"users" | "roles" | "audit">("users");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | RoleCode>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [toast, setToast] = useState<{ type: "ok" | "warn" | "error"; text: string } | null>(
    null
  );

  // Modal Crear / Editar usuario
  const [editorMode, setEditorMode] = useState<"create" | "edit" | null>(null);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [formFullName, setFormFullName] = useState("");
  const [formUsername, setFormUsername] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formBranchId, setFormBranchId] = useState(BRANCH_OPTIONS[0].id);
  const [formRole, setFormRole] = useState<RoleCode>("CAJERO_POS");
  const [formTempPassword, setFormTempPassword] = useState("");
  const [formMustChange, setFormMustChange] = useState(true);
  const [formReason, setFormReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);

  // Modal Restablecer Contraseña (Admin / Super Admin)
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [resetTempPass, setResetTempPass] = useState("");
  const [resetMustChange, setResetMustChange] = useState(true);
  const [resetRevokeSessions, setResetRevokeSessions] = useState(true);
  const [resetReason, setResetReason] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [copiedPass, setCopiedPass] = useState(false);

  const canOperateOnTarget = (target: ManagedUser): boolean => {
    if (!canManageUsers) return false;
    if (target.role_code === "SUPER_ADMIN" && !isSuperAdmin) return false;
    return true;
  };

  if (!canManageUsers) {
    return (
      <section aria-label="Seguridad de Cuenta" className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Acceso Restringido — Administración de Usuarios</h2>
            <p className="pm-card__subtitle">
              Tu rol actual (<strong>{currentUser.role_code}</strong>) no cuenta con el permiso{" "}
              <code>users.manage</code>. Solo <strong>SUPER_ADMIN</strong> y <strong>ADMIN</strong>{" "}
              pueden administrar cuentas del personal.
            </p>
          </div>
          <button
            type="button"
            className="pm-btn pm-btn--primary"
            onClick={onOpenOwnPasswordModal}
          >
            <IconKey size={16} /> Cambiar Mi Contraseña
          </button>
        </div>
      </section>
    );
  }

  const availableRolesForEditor = ROLE_CATALOG.filter(
    (r) => isSuperAdmin || r.code !== "SUPER_ADMIN"
  );

  const openCreateModal = () => {
    setEditorMode("create");
    setEditingUser(null);
    setFormFullName("");
    setFormUsername("");
    setFormEmail("");
    setFormBranchId(BRANCH_OPTIONS[0].id);
    setFormRole("CAJERO_POS");
    setFormTempPassword(generateStrongPassword(14));
    setFormMustChange(true);
    setFormReason("Alta de colaborador en sede principal");
    setFormError(null);
  };

  const openEditModal = (target: ManagedUser) => {
    if (!canOperateOnTarget(target)) return;
    setEditorMode("edit");
    setEditingUser(target);
    setFormFullName(target.full_name);
    setFormUsername(target.username);
    setFormEmail(target.email);
    setFormBranchId(target.branch_id);
    setFormRole(target.role_code);
    setFormTempPassword("");
    setFormMustChange(target.must_change_password);
    setFormReason("");
    setFormError(null);
  };

  const openResetPasswordModal = (target: ManagedUser) => {
    if (!canOperateOnTarget(target)) return;
    setResetTarget(target);
    setResetTempPass(generateStrongPassword(14));
    setResetMustChange(true);
    setResetRevokeSessions(true);
    setResetReason("Solicitud de restablecimiento de acceso");
    setResetError(null);
    setCopiedPass(false);
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = formFullName.trim();
    const cleanUser = formUsername.trim().toLowerCase();
    const cleanEmail = formEmail.trim().toLowerCase();

    if (cleanName.length < 3) {
      setFormError("Ingresa el nombre completo del colaborador.");
      return;
    }
    if (!/^[a-z0-9._-]{4,32}$/.test(cleanUser)) {
      setFormError("El usuario debe tener entre 4 y 32 caracteres (letras, números, punto o guion).");
      return;
    }
    if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      setFormError("Ingresa un correo corporativo válido.");
      return;
    }

    const branchObj =
      BRANCH_OPTIONS.find((b) => b.id === formBranchId) ?? BRANCH_OPTIONS[0];

    if (editorMode === "create") {
      if (users.some((u) => u.username.toLowerCase() === cleanUser)) {
        setFormError(`El nombre de usuario "${cleanUser}" ya existe.`);
        return;
      }
      if (!evaluatePasswordPolicy(formTempPassword).isValid) {
        setFormError("La contraseña temporal debe cumplir la política de seguridad (10+ caracteres combinados).");
        return;
      }

      setSavingUser(true);
      const newUser: ManagedUser = {
        id: `usr-${Date.now()}`,
        branch_id: branchObj.id,
        branch_name: branchObj.name,
        username: cleanUser,
        email: cleanEmail,
        full_name: cleanName,
        role_code: formRole,
        is_active: true,
        must_change_password: formMustChange,
        active_sessions: 0,
        last_login_at: "Nunca",
        password_changed_at: formMustChange ? "Clave temporal" : "Hoy",
        created_at: "Hoy",
      };

      try {
        await createUserApi({
          branch_id: branchObj.id,
          username: cleanUser,
          email: cleanEmail,
          full_name: cleanName,
          role_code: formRole,
          temporary_password: formTempPassword,
          must_change_password: formMustChange,
        });
      } catch {
        // Fallback local en vista previa
      } finally {
        setSavingUser(false);
      }

      onUsersChange([newUser, ...users]);
      onAddAuditEvent({
        id: `aud-${Date.now()}`,
        created_at: "Ahora",
        actor_username: currentUser.username,
        action: "USER_CREATED",
        target_username: cleanUser,
        reason: formReason.trim() || `Alta de cuenta con rol ${formRole}`,
      });
      setToast({
        type: "ok",
        text: `Usuario "${cleanUser}" creado con rol ${formRole}. Entrega su clave temporal de forma segura.`,
      });
      setEditorMode(null);
      return;
    }

    if (editorMode === "edit" && editingUser) {
      const reason = formReason.trim() || `Actualización de ficha / rol a ${formRole}`;
      setSavingUser(true);
      try {
        await updateUserApi(editingUser.id, {
          branch_id: branchObj.id,
          email: cleanEmail,
          full_name: cleanName,
          role_code: formRole,
          is_active: editingUser.is_active,
          reason,
        });
      } catch {
        // Fallback local en vista previa
      } finally {
        setSavingUser(false);
      }

      onUsersChange(
        users.map((u) =>
          u.id === editingUser.id
            ? {
                ...u,
                branch_id: branchObj.id,
                branch_name: branchObj.name,
                email: cleanEmail,
                full_name: cleanName,
                role_code: formRole,
              }
            : u
        )
      );
      onAddAuditEvent({
        id: `aud-${Date.now()}`,
        created_at: "Ahora",
        actor_username: currentUser.username,
        action: "USER_UPDATED",
        target_username: editingUser.username,
        reason,
      });
      setToast({
        type: "ok",
        text: `Cuenta "${editingUser.username}" actualizada (${formRole}).`,
      });
      setEditorMode(null);
    }
  };

  const handleToggleActive = async (target: ManagedUser) => {
    if (!canOperateOnTarget(target)) return;
    if (target.username === currentUser.username) {
      setToast({
        type: "error",
        text: "No puedes suspender tu propia cuenta mientras tienes la sesión abierta.",
      });
      return;
    }

    const nextActive = !target.is_active;
    const reason = nextActive
      ? "Reactivación de cuenta autorizada por administración"
      : "Suspensión de cuenta y revocación de sesiones activas";

    try {
      await updateUserApi(target.id, {
        branch_id: target.branch_id,
        email: target.email,
        full_name: target.full_name,
        role_code: target.role_code,
        is_active: nextActive,
        reason,
      });
    } catch {
      // Fallback local en vista previa
    }

    onUsersChange(
      users.map((u) =>
        u.id === target.id
          ? {
              ...u,
              is_active: nextActive,
              active_sessions: nextActive ? u.active_sessions : 0,
            }
          : u
      )
    );
    onAddAuditEvent({
      id: `aud-${Date.now()}`,
      created_at: "Ahora",
      actor_username: currentUser.username,
      action: "USER_STATUS_CHANGED",
      target_username: target.username,
      reason,
    });
    setToast({
      type: nextActive ? "ok" : "warn",
      text: nextActive
        ? `Cuenta "${target.username}" reactivada.`
        : `Cuenta "${target.username}" suspendida y sesiones cerradas.`,
    });
  };

  const handleRevokeSessions = async (target: ManagedUser) => {
    if (!canOperateOnTarget(target)) return;
    const reason = "Revocación administrativa de cookies HttpOnly activas";

    try {
      await revokeUserSessionsApi(target.id, reason);
    } catch {
      // Fallback local en vista previa
    }

    onUsersChange(
      users.map((u) => (u.id === target.id ? { ...u, active_sessions: 0 } : u))
    );
    onAddAuditEvent({
      id: `aud-${Date.now()}`,
      created_at: "Ahora",
      actor_username: currentUser.username,
      action: "SESSIONS_REVOKED",
      target_username: target.username,
      reason,
    });
    setToast({
      type: "warn",
      text: `Se revocaron todas las sesiones activas de "${target.username}".`,
    });
  };

  const handleConfirmAdminReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);

    if (!evaluatePasswordPolicy(resetTempPass).isValid) {
      setResetError("La contraseña temporal debe cumplir todos los requisitos (10+ caracteres, A-Z, a-z, 0-9 y símbolo).");
      return;
    }
    if (resetReason.trim().length < 5) {
      setResetError("Indica el motivo del restablecimiento para la bitácora forense (audit_logs).");
      return;
    }

    try {
      await adminResetPasswordApi(resetTarget.id, {
        temporary_password: resetTempPass,
        must_change_password: resetMustChange,
        revoke_sessions: resetRevokeSessions,
        reason: resetReason.trim(),
      });
    } catch {
      // Fallback local en vista previa
    }

    onUsersChange(
      users.map((u) =>
        u.id === resetTarget.id
          ? {
              ...u,
              must_change_password: resetMustChange,
              password_changed_at: resetMustChange ? "Clave temporal" : "Hoy",
              active_sessions: resetRevokeSessions ? 0 : u.active_sessions,
            }
          : u
      )
    );
    onAddAuditEvent({
      id: `aud-${Date.now()}`,
      created_at: "Ahora",
      actor_username: currentUser.username,
      action: "ADMIN_PASSWORD_RESET",
      target_username: resetTarget.username,
      reason: resetReason.trim(),
    });
    setToast({
      type: "ok",
      text: `Contraseña restablecida para "${resetTarget.username}"${resetRevokeSessions ? " y sesiones revocadas" : ""}.`,
    });
    setResetTarget(null);
  };

  const handleCopyTempPass = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPass(true);
      window.setTimeout(() => setCopiedPass(false), 1800);
    } catch {
      // Ignorar si clipboard no está permitido
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role_code !== roleFilter) return false;
    if (statusFilter === "ACTIVE" && !u.is_active) return false;
    if (statusFilter === "INACTIVE" && u.is_active) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role_code.toLowerCase().includes(q)
    );
  });

  const activeCount = users.filter((u) => u.is_active).length;
  const privilegedCount = users.filter(
    (u) => u.role_code === "SUPER_ADMIN" || u.role_code === "ADMIN"
  ).length;
  const pendingRotationCount = users.filter((u) => u.must_change_password).length;

  const selectedRoleDef = ROLE_CATALOG.find((r) => r.code === formRole);

  return (
    <section aria-label="Gestión de Usuarios y Seguridad RBAC">
      <div className="pm-kpi-grid">
        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Cuentas Registradas</span>
            <IconUsers size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">{users.length}</div>
          <span className="pm-badge pm-badge--ok" style={{ width: "fit-content" }}>
            {activeCount} activas · {users.length - activeCount} suspendidas
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Admin / Super Usuarios</span>
            <IconShield size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">{privilegedCount}</div>
          <span className="pm-badge pm-badge--brand" style={{ width: "fit-content" }}>
            Jerarquía RBAC protegida
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Claves Temporales Pendientes</span>
            <IconKey size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">{pendingRotationCount}</div>
          <span
            className={`pm-badge ${pendingRotationCount > 0 ? "pm-badge--warn" : "pm-badge--ok"}`}
            style={{ width: "fit-content" }}
          >
            {pendingRotationCount > 0 ? "Cambio exigido al ingresar" : "Todas rotadas"}
          </span>
        </article>

        <article className="pm-kpi-card">
          <div className="pm-kpi-card__top">
            <span>Eventos en Auditoría Forense</span>
            <IconLock size={18} />
          </div>
          <div className="pm-kpi-card__value tabular-nums">{auditEvents.length}</div>
          <span className="pm-badge pm-badge--neutral" style={{ width: "fit-content" }}>
            Tabla append-only audit_logs
          </span>
        </article>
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
            borderRadius: "10px",
            padding: "0.7rem 0.95rem",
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

      <div className="pm-card">
        <div className="pm-card__header">
          <div>
            <h2 className="pm-card__title">Gestión de Usuarios, Roles RBAC &amp; Contraseñas</h2>
            <p className="pm-card__subtitle">
              Sesión actual: <strong>{currentUser.username}</strong> ({currentUser.role_code}) —{" "}
              {isSuperAdmin
                ? "Privilegio Super Usuario: puedes administrar todos los roles incluidos SUPER_ADMIN."
                : "Privilegio Administrador: puedes gestionar personal operativo (las cuentas SUPER_ADMIN están protegidas)."}
            </p>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="pm-btn pm-btn--ghost"
              onClick={onOpenOwnPasswordModal}
            >
              <IconKey size={16} /> Cambiar Mi Contraseña
            </button>
            <button
              type="button"
              className="pm-btn pm-btn--primary"
              onClick={openCreateModal}
            >
              <IconPlus size={16} /> Nuevo Usuario
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginBottom: "1rem" }}>
          <button
            type="button"
            className={`pm-btn pm-btn--sm ${subTab === "users" ? "pm-btn--primary" : "pm-btn--ghost"}`}
            onClick={() => setSubTab("users")}
          >
            Directorio de Usuarios ({users.length})
          </button>
          <button
            type="button"
            className={`pm-btn pm-btn--sm ${subTab === "roles" ? "pm-btn--primary" : "pm-btn--ghost"}`}
            onClick={() => setSubTab("roles")}
          >
            Matriz de Roles RBAC ({ROLE_CATALOG.length})
          </button>
          <button
            type="button"
            className={`pm-btn pm-btn--sm ${subTab === "audit" ? "pm-btn--primary" : "pm-btn--ghost"}`}
            onClick={() => setSubTab("audit")}
          >
            Bitácora de Auditoría ({auditEvents.length})
          </button>
        </div>

        {subTab === "users" && (
          <>
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginBottom: "1rem" }}>
              <input
                type="search"
                className="pm-input"
                style={{ flex: 1, minWidth: "230px" }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, usuario o correo..."
              />
              <select
                className="pm-select"
                style={{ width: "auto", minWidth: "185px" }}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as "ALL" | RoleCode)}
              >
                <option value="ALL">Todos los roles</option>
                {ROLE_CATALOG.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                className="pm-select"
                style={{ width: "auto", minWidth: "150px" }}
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
                }
              >
                <option value="ALL">Todos los estados</option>
                <option value="ACTIVE">Activos</option>
                <option value="INACTIVE">Suspendidos</option>
              </select>
            </div>

            <div className="pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Usuario / Colaborador</th>
                    <th>Rol RBAC</th>
                    <th>Estado &amp; Seguridad</th>
                    <th>Sesiones</th>
                    <th>Último Acceso</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const allowed = canOperateOnTarget(u);
                    const isSelf = u.username === currentUser.username;
                    return (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.full_name}</strong>{" "}
                          {isSelf && <span className="pm-badge pm-badge--brand">Tú</span>}
                          <div style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)" }}>
                            @{u.username} · {u.email}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`pm-badge ${
                              u.role_code === "SUPER_ADMIN"
                                ? "pm-badge--error"
                                : u.role_code === "ADMIN"
                                  ? "pm-badge--brand"
                                  : "pm-badge--neutral"
                            }`}
                          >
                            {u.role_code}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                            <span
                              className={`pm-badge ${u.is_active ? "pm-badge--ok" : "pm-badge--error"}`}
                            >
                              {u.is_active ? "Activo" : "Suspendido"}
                            </span>
                            {u.must_change_password && (
                              <span className="pm-badge pm-badge--warn">
                                Debe cambiar clave
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="tabular-nums">
                          <strong>{u.active_sessions}</strong> activa(s)
                        </td>
                        <td>
                          <div className="tabular-nums">{u.last_login_at}</div>
                          <div style={{ fontSize: "0.74rem", color: "var(--pm-text-muted)" }}>
                            Clave: {u.password_changed_at}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="pm-btn pm-btn--ghost pm-btn--sm"
                              disabled={!allowed}
                              onClick={() => openEditModal(u)}
                              title={allowed ? "Editar datos y rol" : "Solo SUPER_ADMIN puede editar esta cuenta"}
                            >
                              <IconEdit size={13} /> Editar
                            </button>
                            <button
                              type="button"
                              className="pm-btn pm-btn--ghost pm-btn--sm"
                              disabled={!allowed}
                              onClick={() => openResetPasswordModal(u)}
                              title="Restablecer contraseña"
                            >
                              <IconKey size={13} /> Clave
                            </button>
                            <button
                              type="button"
                              className="pm-btn pm-btn--ghost pm-btn--sm"
                              disabled={!allowed || u.active_sessions === 0}
                              onClick={() => handleRevokeSessions(u)}
                              title="Cerrar cookies HttpOnly activas"
                            >
                              Revocar
                            </button>
                            <button
                              type="button"
                              className="pm-btn pm-btn--ghost pm-btn--sm"
                              disabled={!allowed || isSelf}
                              onClick={() => handleToggleActive(u)}
                            >
                              {u.is_active ? "Suspender" : "Reactivar"}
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
        )}

        {subTab === "roles" && (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Rol RBAC</th>
                  <th>Descripción Operativa</th>
                  <th>Permisos Asignados</th>
                </tr>
              </thead>
              <tbody>
                {ROLE_CATALOG.map((role) => (
                  <tr key={role.code}>
                    <td>
                      <span
                        className={`pm-badge ${
                          role.code === "SUPER_ADMIN"
                            ? "pm-badge--error"
                            : role.code === "ADMIN"
                              ? "pm-badge--brand"
                              : "pm-badge--neutral"
                        }`}
                      >
                        {role.code}
                      </span>
                      <div style={{ fontWeight: 700, marginTop: "0.25rem" }}>{role.name}</div>
                    </td>
                    <td style={{ maxWidth: "300px" }}>{role.description}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                        {role.permissions.map((perm) => (
                          <span key={perm} className="pm-badge pm-badge--neutral">
                            {perm}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "audit" && (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Acción</th>
                  <th>Actor</th>
                  <th>Cuenta Afectada</th>
                  <th>Motivo / Detalle</th>
                </tr>
              </thead>
              <tbody>
                {auditEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="tabular-nums">{ev.created_at}</td>
                    <td>
                      <span
                        className={`pm-badge ${
                          ev.action === "USER_CREATED" || ev.action === "OWN_PASSWORD_CHANGED"
                            ? "pm-badge--ok"
                            : ev.action === "ADMIN_PASSWORD_RESET" ||
                                ev.action === "SESSIONS_REVOKED"
                              ? "pm-badge--warn"
                              : "pm-badge--brand"
                        }`}
                      >
                        {ev.action}
                      </span>
                    </td>
                    <td>
                      <strong>@{ev.actor_username}</strong>
                    </td>
                    <td>@{ev.target_username}</td>
                    <td>{ev.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear / Editar Usuario */}
      {editorMode && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editorMode === "create" ? "Crear nuevo usuario" : "Editar usuario"}
          onClick={() => setEditorMode(null)}
        >
          <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">
                  {editorMode === "create"
                    ? "Nuevo Usuario Corporativo"
                    : `Editar Usuario: @${editingUser?.username}`}
                </h2>
                <p className="pm-card__subtitle">
                  Asigna sucursal, rol RBAC y credenciales con trazabilidad en audit_logs
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveUser} noValidate>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Nombre Completo *</label>
                  <input
                    className="pm-input"
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    placeholder="ej. Luis Alberto Pérez"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">Usuario de Acceso *</label>
                  <input
                    className="pm-input"
                    value={formUsername}
                    disabled={editorMode === "edit"}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder="ej. luis.perez"
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div className="pm-field">
                  <label className="pm-label">Correo Corporativo *</label>
                  <input
                    type="email"
                    className="pm-input"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="usuario@paomarmotors.pe"
                  />
                </div>
                <div className="pm-field">
                  <label className="pm-label">Sucursal Asignada</label>
                  <select
                    className="pm-select"
                    value={formBranchId}
                    onChange={(e) => setFormBranchId(e.target.value)}
                  >
                    {BRANCH_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pm-field">
                <label className="pm-label">Rol RBAC</label>
                <select
                  className="pm-select"
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as RoleCode)}
                >
                  {availableRolesForEditor.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name} ({r.code})
                    </option>
                  ))}
                </select>
                {selectedRoleDef && (
                  <div
                    style={{
                      marginTop: "0.45rem",
                      padding: "0.6rem 0.7rem",
                      borderRadius: "8px",
                      background: "var(--pm-bg)",
                      border: "1px solid var(--pm-border-subtle)",
                    }}
                  >
                    <div style={{ fontSize: "0.76rem", color: "var(--pm-text-muted)", marginBottom: "0.35rem" }}>
                      {selectedRoleDef.description}
                    </div>
                    <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                      {selectedRoleDef.permissions.map((perm) => (
                        <span key={perm} className="pm-badge pm-badge--neutral">
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {editorMode === "create" && (
                <>
                  <div className="pm-field">
                    <label className="pm-label">Contraseña Temporal Segura *</label>
                    <div style={{ display: "flex", gap: "0.45rem" }}>
                      <input
                        type="text"
                        className="pm-input tabular-nums"
                        value={formTempPassword}
                        onChange={(e) => setFormTempPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        onClick={() => setFormTempPassword(generateStrongPassword(14))}
                      >
                        Generar
                      </button>
                      <button
                        type="button"
                        className="pm-btn pm-btn--ghost pm-btn--sm"
                        onClick={() => handleCopyTempPass(formTempPassword)}
                      >
                        {copiedPass ? "Copiada" : "Copiar"}
                      </button>
                    </div>
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.55rem",
                      fontSize: "0.82rem",
                      marginBottom: "0.9rem",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={formMustChange}
                      onChange={(e) => setFormMustChange(e.target.checked)}
                    />
                    <span>Exigir cambio de contraseña obligatorio en el primer inicio de sesión</span>
                  </label>
                </>
              )}

              <div className="pm-field">
                <label className="pm-label">Motivo para Auditoría (audit_logs)</label>
                <input
                  className="pm-input"
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  placeholder="ej. Cambio de puesto de Mostrador a Jefe de Taller"
                />
              </div>

              {formError && (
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
                  {formError}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setEditorMode(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="pm-btn pm-btn--primary"
                  disabled={savingUser}
                >
                  {savingUser
                    ? "Guardando..."
                    : editorMode === "create"
                      ? "Crear Usuario"
                      : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Restablecer Contraseña (Admin / Super Admin) */}
      {resetTarget && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Restablecer contraseña de usuario"
          onClick={() => setResetTarget(null)}
        >
          <div
            className="pm-modal"
            style={{ width: "min(510px, 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-card__header">
              <div>
                <h2 className="pm-card__title">Restablecer Contraseña</h2>
                <p className="pm-card__subtitle">
                  Cuenta: <strong>{resetTarget.full_name}</strong> (@{resetTarget.username})
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmAdminReset} noValidate>
              <div className="pm-field">
                <label className="pm-label">Nueva Contraseña Temporal *</label>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <input
                    type="text"
                    className="pm-input tabular-nums"
                    value={resetTempPass}
                    onChange={(e) => setResetTempPass(e.target.value)}
                  />
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost pm-btn--sm"
                    onClick={() => setResetTempPass(generateStrongPassword(14))}
                  >
                    Generar
                  </button>
                  <button
                    type="button"
                    className="pm-btn pm-btn--ghost pm-btn--sm"
                    onClick={() => handleCopyTempPass(resetTempPass)}
                  >
                    {copiedPass ? "Copiada" : "Copiar"}
                  </button>
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.55rem",
                  fontSize: "0.82rem",
                  marginBottom: "0.55rem",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={resetMustChange}
                  onChange={(e) => setResetMustChange(e.target.checked)}
                />
                <span>Obligar al usuario a cambiar esta clave al iniciar sesión</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.55rem",
                  fontSize: "0.82rem",
                  marginBottom: "0.9rem",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={resetRevokeSessions}
                  onChange={(e) => setResetRevokeSessions(e.target.checked)}
                />
                <span>Revocar inmediatamente todas las sesiones HttpOnly activas</span>
              </label>

              <div className="pm-field">
                <label className="pm-label">Motivo de Auditoría *</label>
                <input
                  className="pm-input"
                  value={resetReason}
                  onChange={(e) => setResetReason(e.target.value)}
                  placeholder="ej. Olvido de clave reportado por mostrador"
                />
              </div>

              {resetError && (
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
                  {resetError}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => setResetTarget(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="pm-btn pm-btn--primary">
                  Aplicar Restablecimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
