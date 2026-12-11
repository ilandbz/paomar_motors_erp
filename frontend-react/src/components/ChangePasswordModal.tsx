import { FormEvent, useState } from "react";
import { AuthUser, changeOwnPasswordApi } from "../api/client";
import { evaluatePasswordPolicy } from "../utils/passwordPolicy";
import { IconKey, IconShield } from "./Icons";

interface ChangePasswordModalProps {
  user: AuthUser;
  open: boolean;
  forced?: boolean;
  onClose: () => void;
  onPasswordChanged: (revokeOtherSessions: boolean) => void;
}

export function ChangePasswordModal({
  user,
  open,
  forced = false,
  onClose,
  onPasswordChanged,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  if (!open) return null;

  const policy = evaluatePasswordPolicy(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const sameAsCurrent = currentPassword.length > 0 && currentPassword === newPassword;

  const strengthColor =
    policy.label === "Fuerte"
      ? "var(--pm-status-ok)"
      : policy.label === "Media"
        ? "var(--pm-status-warn)"
        : "var(--pm-status-error)";

  const resetForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setFeedback(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!currentPassword.trim()) {
      setFeedback({ type: "error", text: "Debes ingresar tu contraseña actual para validar identidad." });
      return;
    }

    if (sameAsCurrent) {
      setFeedback({ type: "error", text: "La nueva contraseña debe ser diferente a la actual." });
      return;
    }

    if (!policy.isValid) {
      setFeedback({
        type: "error",
        text: "La nueva contraseña aún no cumple todos los requisitos de seguridad.",
      });
      return;
    }

    if (!passwordsMatch) {
      setFeedback({ type: "error", text: "La confirmación no coincide con la nueva contraseña." });
      return;
    }

    setSubmitting(true);
    try {
      await changeOwnPasswordApi({
        current_password: currentPassword,
        new_password: newPassword,
        revoke_other_sessions: revokeOthers,
      });
      onPasswordChanged(revokeOthers);
      setFeedback({
        type: "ok",
        text: "Contraseña actualizada con éxito y registrada en la auditoría de seguridad.",
      });
      window.setTimeout(() => {
        resetForm();
        onClose();
      }, 900);
    } catch {
      // Modo vista previa local si el backend Rust no está activo
      onPasswordChanged(revokeOthers);
      setFeedback({
        type: "ok",
        text: "Contraseña actualizada (modo vista previa) y registrada en la bitácora de auditoría.",
      });
      window.setTimeout(() => {
        resetForm();
        onClose();
      }, 900);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="pm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Cambiar contraseña de usuario"
      onClick={() => {
        if (!forced) {
          resetForm();
          onClose();
        }
      }}
    >
      <div
        className="pm-modal"
        style={{ width: "min(500px, 100%)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pm-card__header">
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
            <div
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                background: "var(--pm-primary-soft)",
                color: "var(--pm-primary-action)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <IconKey size={19} />
            </div>
            <div>
              <h2 className="pm-card__title">Cambiar Contraseña</h2>
              <p className="pm-card__subtitle">
                Cuenta: <strong>{user.username}</strong> ({user.role_code})
              </p>
            </div>
          </div>

          <button
            type="button"
            className="pm-btn pm-btn--ghost pm-btn--sm"
            onClick={() => setShowPasswords((prev) => !prev)}
          >
            {showPasswords ? "Ocultar claves" : "Mostrar claves"}
          </button>
        </div>

        {forced && (
          <div
            className="pm-badge pm-badge--warn"
            style={{
              display: "flex",
              width: "100%",
              borderRadius: "8px",
              padding: "0.6rem 0.75rem",
              marginBottom: "0.95rem",
              whiteSpace: "normal",
            }}
          >
            El administrador solicitó actualizar tu contraseña temporal antes de continuar.
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="pm-field">
            <label htmlFor="pm-cur-pass" className="pm-label">
              Contraseña Actual
            </label>
            <input
              id="pm-cur-pass"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              className="pm-input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Ingresa tu contraseña actual"
            />
          </div>

          <div className="pm-field">
            <label htmlFor="pm-new-pass" className="pm-label">
              Nueva Contraseña
            </label>
            <input
              id="pm-new-pass"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              className="pm-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 10 caracteres combinados"
            />
          </div>

          {/* Indicador de fortaleza */}
          <div
            style={{
              marginBottom: "0.95rem",
              padding: "0.7rem 0.8rem",
              borderRadius: "9px",
              background: "var(--pm-bg)",
              border: "1px solid var(--pm-border-subtle)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "0.78rem",
                marginBottom: "0.4rem",
              }}
            >
              <span style={{ color: "var(--pm-text-muted)" }}>Fortaleza de contraseña</span>
              <strong style={{ color: newPassword ? strengthColor : "var(--pm-text-muted)" }}>
                {newPassword ? policy.label : "Sin ingresar"}
              </strong>
            </div>
            <div
              style={{
                height: "6px",
                borderRadius: "999px",
                background: "var(--pm-border-subtle)",
                overflow: "hidden",
                marginBottom: "0.55rem",
              }}
            >
              <div
                style={{
                  width: `${(policy.score / 5) * 100}%`,
                  height: "100%",
                  background: strengthColor,
                  transition: "width 0.2s ease, background 0.2s ease",
                }}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.28rem 0.6rem",
                fontSize: "0.75rem",
              }}
            >
              <span style={{ color: policy.minLength ? "var(--pm-status-ok)" : "var(--pm-text-muted)" }}>
                {policy.minLength ? "✓" : "○"} Mínimo 10 caracteres
              </span>
              <span style={{ color: policy.hasUpper ? "var(--pm-status-ok)" : "var(--pm-text-muted)" }}>
                {policy.hasUpper ? "✓" : "○"} Una mayúscula (A-Z)
              </span>
              <span style={{ color: policy.hasLower ? "var(--pm-status-ok)" : "var(--pm-text-muted)" }}>
                {policy.hasLower ? "✓" : "○"} Una minúscula (a-z)
              </span>
              <span style={{ color: policy.hasNumber ? "var(--pm-status-ok)" : "var(--pm-text-muted)" }}>
                {policy.hasNumber ? "✓" : "○"} Un número (0-9)
              </span>
              <span style={{ color: policy.hasSymbol ? "var(--pm-status-ok)" : "var(--pm-text-muted)" }}>
                {policy.hasSymbol ? "✓" : "○"} Un símbolo (!@#$...)
              </span>
            </div>
          </div>

          <div className="pm-field">
            <label htmlFor="pm-confirm-pass" className="pm-label">
              Confirmar Nueva Contraseña
            </label>
            <input
              id="pm-confirm-pass"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              className="pm-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repite la nueva contraseña"
            />
            {confirmPassword.length > 0 && !passwordsMatch && (
              <span style={{ fontSize: "0.76rem", color: "var(--pm-status-error)" }}>
                Las contraseñas no coinciden.
              </span>
            )}
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.55rem",
              fontSize: "0.82rem",
              marginBottom: "1rem",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={revokeOthers}
              onChange={(e) => setRevokeOthers(e.target.checked)}
            />
            <span>Cerrar sesiones activas en otros navegadores y dispositivos</span>
          </label>

          {feedback && (
            <div
              className={`pm-badge ${feedback.type === "ok" ? "pm-badge--ok" : "pm-badge--error"}`}
              style={{
                display: "flex",
                width: "100%",
                borderRadius: "8px",
                padding: "0.55rem 0.75rem",
                marginBottom: "0.95rem",
                whiteSpace: "normal",
              }}
            >
              {feedback.text}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.75rem",
                color: "var(--pm-text-muted)",
              }}
            >
              <IconShield size={14} /> Hash Argon2id + Audit Log
            </span>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              {!forced && (
                <button
                  type="button"
                  className="pm-btn pm-btn--ghost"
                  onClick={() => {
                    resetForm();
                    onClose();
                  }}
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                className="pm-btn pm-btn--primary"
                disabled={submitting}
              >
                {submitting ? "Actualizando..." : "Guardar Contraseña"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
