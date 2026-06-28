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

export function fetchPricingMeta() {
  return request("/admin/pricing/meta");
}

export function searchPricingBrands(q = "") {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  const qs = params.toString();
  return request(`/admin/pricing/brands${qs ? `?${qs}` : ""}`);
}

export function fetchBrandProductLines(brand) {
  const params = new URLSearchParams({ brand: brand.trim() });
  return request(`/admin/pricing/brands/lines?${params}`);
}

export function fetchPricingRules() {
  return request("/admin/pricing/rules");
}

export function createPricingRule(body) {
  return request("/admin/pricing/rules", { method: "POST", body: JSON.stringify(body) });
}

export function updatePricingRule(id, body) {
  return request(`/admin/pricing/rules/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deletePricingRule(id) {
  return request(`/admin/pricing/rules/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function searchAdminProducts({ search = "", page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search) params.set("search", search);
  return request(`/admin/pricing/products?${params}`);
}

export function updateProductOverride(sku, body) {
  return request(`/admin/pricing/products/${encodeURIComponent(sku)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}
