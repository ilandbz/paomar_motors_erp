export interface OmniboxItem {
  catalog_item_id: string;
  sku: string;
  oem_code: string | null;
  name: string;
  item_type: "PART" | "LUBRICANT_BULK" | "SERVICE";
  workshop_dispatch_mode?: "RESERVE_ON_APPROVE" | "IMMEDIATE_VOUCHER";
  unit_of_measure?: string;
  brand?: string;
  image_url?: string;
  size_spec?: string;
  color?: string;
  specs?: Record<string, string>;
  unit_cost?: string;
  vehicle_fitment?: string;
  shelf_location: string | null;
  sale_price: string;
  default_tax_affectation: "10" | "20" | "30";
  physical_qty: string;
  reserved_qty: string;
  available_qty: string;
}

export type RoleCode = "SUPER_ADMIN" | "ADMIN" | "CAJERO_POS" | "JEFE_TALLER" | "ALMACENERO";

export interface AuthUser {
  user_id: string;
  branch_id: string;
  warehouse_id: string;
  branch_name: string;
  warehouse_name: string;
  username: string;
  full_name: string;
  role_code: RoleCode | string;
  permissions: string[];
  must_change_password?: boolean;
  mode: "api" | "preview";
}

export interface ManagedUser {
  id: string;
  branch_id: string;
  branch_name: string;
  username: string;
  email: string;
  full_name: string;
  role_code: RoleCode;
  is_active: boolean;
  must_change_password: boolean;
  active_sessions: number;
  last_login_at: string;
  password_changed_at: string;
  created_at: string;
}

export interface UserAuditEvent {
  id: string;
  created_at: string;
  actor_username: string;
  action:
    | "USER_CREATED"
    | "USER_UPDATED"
    | "USER_STATUS_CHANGED"
    | "ADMIN_PASSWORD_RESET"
    | "OWN_PASSWORD_CHANGED"
    | "SESSIONS_REVOKED";
  target_username: string;
  reason: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

function readCsrfCookie(): string {
  const match = document.cookie.match(/(?:^|;\s*)paomar_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

/**
 * Security-by-Design fetch wrapper:
 * - Always sends HttpOnly session cookies via `credentials: "include"`.
 * - Never touches localStorage/sessionStorage for auth tokens.
 * - Attaches X-CSRF-TOKEN on mutating HTTP methods.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  if (method !== "GET" && method !== "HEAD") {
    headers.set("Content-Type", "application/json");
    const csrf = readCsrfCookie();
    if (csrf) {
      headers.set("X-CSRF-TOKEN", csrf);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? body.message ?? `HTTP ${res.status}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export async function fetchCurrentSession(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{
      user_id: string;
      branch_id: string;
      username: string;
      role_code: string;
      permissions: string[];
      must_change_password?: boolean;
    }>("/auth/me");
    return {
      user_id: data.user_id,
      branch_id: data.branch_id,
      warehouse_id: "01940000-0000-7000-8000-000000000002",
      branch_name: "Sede Principal — Paomar Motor's E.I.R.L.",
      warehouse_name: "Almacén Central",
      username: data.username,
      full_name: data.username,
      role_code: data.role_code,
      permissions: data.permissions,
      must_change_password: data.must_change_password ?? false,
      mode: "api",
    };
  } catch {
    return null;
  }
}

export async function loginWithApi(payload: {
  username: string;
  password: string;
  branch_id: string;
}): Promise<AuthUser> {
  const data = await apiFetch<{
    user_id: string;
    branch_id: string;
    username: string;
    role_code: string;
    permissions: string[];
    must_change_password?: boolean;
  }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return {
    user_id: data.user_id,
    branch_id: data.branch_id,
    warehouse_id: "01940000-0000-7000-8000-000000000002",
    branch_name: "Sede Principal — Paomar Motor's E.I.R.L.",
    warehouse_name: "Almacén Central",
    username: data.username,
    full_name: data.username,
    role_code: data.role_code,
    permissions: data.permissions,
    must_change_password: data.must_change_password ?? false,
    mode: "api",
  };
}

export async function logoutSession(): Promise<void> {
  try {
    await apiFetch<void>("/auth/logout", { method: "POST" });
  } catch {
    // Ignore when backend is offline in preview mode
  }
}

export function changeOwnPasswordApi(payload: {
  current_password: string;
  new_password: string;
  revoke_other_sessions: boolean;
}): Promise<void> {
  return apiFetch<void>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createUserApi(payload: {
  branch_id: string;
  username: string;
  email: string;
  full_name: string;
  role_code: RoleCode;
  temporary_password: string;
  must_change_password: boolean;
}): Promise<ManagedUser> {
  return apiFetch<ManagedUser>("/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUserApi(
  userId: string,
  payload: {
    branch_id: string;
    email: string;
    full_name: string;
    role_code: RoleCode;
    is_active: boolean;
    reason: string;
  }
): Promise<ManagedUser> {
  return apiFetch<ManagedUser>(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function adminResetPasswordApi(
  userId: string,
  payload: {
    temporary_password: string;
    must_change_password: boolean;
    revoke_sessions: boolean;
    reason: string;
  }
): Promise<void> {
  return apiFetch<void>(`/admin/users/${encodeURIComponent(userId)}/reset-password`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function revokeUserSessionsApi(userId: string, reason: string): Promise<void> {
  return apiFetch<void>(`/admin/users/${encodeURIComponent(userId)}/revoke-sessions`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function createCatalogItemApi(payload: {
  branch_id: string;
  warehouse_id: string;
  sku: string;
  oem_code: string | null;
  name: string;
  item_type: "PART" | "LUBRICANT_BULK" | "SERVICE";
  workshop_dispatch_mode: "RESERVE_ON_APPROVE" | "IMMEDIATE_VOUCHER";
  unit_of_measure: string;
  default_tax_affectation: "10" | "20" | "30";
  unit_cost: string;
  sale_price: string;
  shelf_location: string | null;
  vehicle_fitment: string;
  initial_qty: string;
}): Promise<OmniboxItem> {
  return apiFetch<OmniboxItem>("/inventory/items", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCatalogItemApi(
  catalogItemId: string,
  payload: {
    oem_code: string | null;
    name: string;
    workshop_dispatch_mode: "RESERVE_ON_APPROVE" | "IMMEDIATE_VOUCHER";
    unit_of_measure: string;
    default_tax_affectation: "10" | "20" | "30";
    unit_cost: string;
    sale_price: string;
    shelf_location: string | null;
    vehicle_fitment: string;
  }
): Promise<OmniboxItem> {
  return apiFetch<OmniboxItem>(`/inventory/items/${encodeURIComponent(catalogItemId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function registerStockMovementApi(payload: {
  branch_id: string;
  warehouse_id: string;
  catalog_item_id: string;
  movement_type: "PURCHASE_IN" | "DIRECT_PURCHASE_IN" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";
  qty: string;
  unit_cost: string;
  reference: string;
  notes: string;
}): Promise<void> {
  return apiFetch<void>("/inventory/movements", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function searchOmnibox(
  branchId: string,
  warehouseId: string,
  query: string,
  signal?: AbortSignal
): Promise<OmniboxItem[]> {
  const qs = new URLSearchParams({
    branch_id: branchId,
    warehouse_id: warehouseId,
    q: query,
  });
  return apiFetch<OmniboxItem[]>(`/inventory/search?${qs.toString()}`, { signal });
}
