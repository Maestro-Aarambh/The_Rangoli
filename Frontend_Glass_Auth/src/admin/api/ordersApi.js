import { API_BASE } from "@/config/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchOrders({ page = 1, limit = 20, status = "", search = "" } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set("status", status);
  if (search) params.set("search", search);
  return request(`/orders?${params}`);
}

export function fetchOrderStats() {
  return request("/orders/stats");
}

export function fetchOrderById(id) {
  return request(`/orders/${id}`);
}

export function patchOrderStatus(id, status) {
  return request(`/orders/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}
