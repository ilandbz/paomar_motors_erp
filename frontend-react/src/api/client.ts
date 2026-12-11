export interface OmniboxItem {
  catalog_item_id: string;
  sku: string;
  oem_code: string | null;
  name: string;
  item_type: "PART" | "LUBRICANT_BULK" | "SERVICE";
  workshop_dispatch_mode?: "RESERVE_ON_APPROVE" | "IMMEDIATE_VOUCHER";
  vehicle_fitment?: string;
  shelf_location: string | null;
  sale_price: string;
  default_tax_affectation: "10" | "20" | "30";
  physical_qty: string;
  reserved_qty: string;
  available_qty: string;
}

export interface AuthUser {
  user_id: string;
  branch_id: string;
  warehouse_id: string;
  branch_name: string;
  warehouse_name: string;
  username: string;
  full_name: string;
  role_code: "ADMIN" | "CAJERO_POS" | "JEFE_TALLER" | "ALMACENERO" | string;
  permissions: string[];
  mode: "api" | "preview";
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
    throw new Error(body.error ?? `HTTP ${res.status}`);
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
