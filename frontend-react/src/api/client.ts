export interface OmniboxItem {
  catalog_item_id: string;
  sku: string;
  oem_code: string | null;
  name: string;
  item_type: "PART" | "LUBRICANT_BULK" | "SERVICE";
  shelf_location: string | null;
  sale_price: string;
  default_tax_affectation: "10" | "20" | "30";
  physical_qty: string;
  reserved_qty: string;
  available_qty: string;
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

  return (await res.json()) as T;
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
