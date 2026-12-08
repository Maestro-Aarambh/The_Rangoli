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

export async function downloadBulkCsvTemplate(sourceCollection) {
  const params = new URLSearchParams({ source_collection: sourceCollection });
  const res = await fetch(`${API_BASE}/admin/products/bulk-csv/template?${params}`, {
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sourceCollection}-products-template.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function bulkUploadProductsCsv(sourceCollection, file, note = "") {
  const form = new FormData();
  form.append("source_collection", sourceCollection);
  form.append("csv", file);
  if (note.trim()) form.append("note", note.trim());

  const res = await fetch(`${API_BASE}/admin/products/bulk-csv`, {
    method: "POST",
    credentials: "include",
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const parts = [data.message || `Upload failed (${res.status})`];
    if (data.errors?.length) parts.push(data.errors.join(" "));
    if (data.rowErrors?.length) {
      const sample = data.rowErrors
        .slice(0, 3)
        .map((r) => `Line ${r.line} (${r.sku || "?"}): ${r.errors.join(", ")}`)
        .join("; ");
      parts.push(sample);
    }
    if (data.existingSkus?.length) {
      parts.push(`Existing: ${data.existingSkus.join(", ")}`);
    }
    throw new Error(parts.filter(Boolean).join(" — "));
  }
  return data;
}
