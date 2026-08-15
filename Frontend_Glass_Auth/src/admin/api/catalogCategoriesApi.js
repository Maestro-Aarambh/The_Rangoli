import { API_BASE } from "@/config/api";

async function parseResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  return parseResponse(res);
}

export function fetchAdminCatalogCategories() {
  return request("/admin/catalog/categories");
}

export function createCatalogCategory(body) {
  return request("/admin/catalog/categories", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateCatalogCategory(id, body) {
  return request(`/admin/catalog/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteCatalogCategory(id) {
  return request(`/admin/catalog/categories/${id}`, { method: "DELETE" });
}

export function notifyCatalogRefresh() {
  window.dispatchEvent(new Event("catalog:refresh"));
}
