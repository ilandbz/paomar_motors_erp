/**
 * Persistencia local SOLO para datos de prueba en Modo Vista Previa.
 * NUNCA almacena tokens de sesión, contraseñas ni credenciales de autenticación.
 */

const PREFIX = "paomar_preview_v1:";

export function loadPreviewState<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function savePreviewState<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Si se excede cuota del navegador, ignorar silenciosamente sin romper la UI
  }
}
