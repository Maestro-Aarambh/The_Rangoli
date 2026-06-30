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

function buildProductFormData(body, files = []) {
  const form = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    form.append(key, String(value));
  });
  for (const file of files) {
    form.append("imageFiles", file);
  }
  return form;
}

export function fetchProductMeta() {
  return request("/admin/products/meta");
}

export function searchCatalogAdminProducts({ search = "", page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search) params.set("search", search);
  return request(`/admin/products/catalog?${params}`);
}

export function fetchProductChanges({ page = 1, limit = 20, sku = "" } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (sku) params.set("sku", sku);
  return request(`/admin/products/changes?${params}`);
}

export function fetchProductBySku(sku) {
  return request(`/admin/products/${encodeURIComponent(sku)}`);
}

export async function createProduct(body, files = []) {
  if (files?.length) {
    const res = await fetch(`${API_BASE}/admin/products`, {
      method: "POST",
      credentials: "include",
      body: buildProductFormData(body, files),
    });
    return parseResponse(res);
  }
  return request("/admin/products", { method: "POST", body: JSON.stringify(body) });
}

export async function updateProduct(sku, body, files = []) {
  if (files?.length) {
    const res = await fetch(`${API_BASE}/admin/products/${encodeURIComponent(sku)}`, {
      method: "PATCH",
      credentials: "include",
      body: buildProductFormData(body, files),
    });
    return parseResponse(res);
  }
  return request(`/admin/products/${encodeURIComponent(sku)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteProduct(sku, body = {}) {
  return request(`/admin/products/${encodeURIComponent(sku)}`, {
    method: "DELETE",
    body: JSON.stringify(body),
  });
}

export function revertProductChange(changeId) {
  return request(`/admin/products/changes/${encodeURIComponent(changeId)}/revert`, {
    method: "POST",
  });
}

export function retryProductRagSync(sku) {
  return request(`/admin/products/${encodeURIComponent(sku)}/sync-rag`, { method: "POST" });
}

export async function uploadProductImages(sku, files) {
  const form = new FormData();
  for (const file of files) {
    form.append("imageFiles", file);
  }
  const res = await fetch(`${API_BASE}/admin/products/${encodeURIComponent(sku)}/images`, {
    method: "POST",
    credentials: "include",
    body: form,
  });
  return parseResponse(res);
}
