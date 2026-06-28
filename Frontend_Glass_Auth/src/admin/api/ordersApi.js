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

export function fetchOrderStats({ range = "7d", month = "" } = {}) {
  const params = new URLSearchParams({ range });
  if (range === "month" && month) params.set("month", month);
  return request(`/orders/stats?${params}`);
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

export function deleteOrder(id) {
  return request(`/orders/${id}`, { method: "DELETE" });
}

export function patchOrderPricing(id, payload) {
  return request(`/orders/${id}/pricing`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

function parseFilename(contentDisposition) {
  if (!contentDisposition) return null;
  const match = /filename="([^"]+)"/i.exec(contentDisposition);
  return match?.[1] || null;
}

export async function downloadOrderInvoice(orderId) {
  const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(orderId)}/invoice`, {
    credentials: "include",
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || `Download failed (${res.status})`);
  }

  const blob = await res.blob();
  const filename =
    parseFilename(res.headers.get("Content-Disposition"))
    || `rangoli-quote-${orderId}.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
