import { API_BASE } from "@/config/api";

const BASE = API_BASE;

const CACHE_TTL = {
  filters: 5 * 60 * 1000,
  list:    30 * 1000,
  detail:  2 * 60 * 1000,
  search:  15 * 1000,
};

const cache = new Map();

function buildQuery(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) {
      if (value.length === 0) return;
      value.forEach(v => params.append(key, v));
    } else {
      params.set(key, value);
    }
  });

  return params.toString();
}

function getCached(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > hit.ttl) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function setCached(key, value, ttl) {
  cache.set(key, { value, at: Date.now(), ttl });
}

async function fetchJson(url, { ttl } = {}) {
  if (ttl) {
    const cached = getCached(url);
    if (cached) return cached;
  }

  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`Request failed: ${res.status} ${url}`);

  const json = await res.json();
  if (ttl) setCached(url, json, ttl);
  return json;
}

/**
 * Get products for a category with optional filters and page.
 * category: "faucets" | "basins" | "showers" | "sanitaryware" | "accessories" | "pipes"
 */
export async function getProducts(category, filters = {}, page = 1) {
  const { price, filterOrder, ...rest } = filters;
  const mapped = { ...rest, page };
  if (Array.isArray(price)) {
    if (price[0] !== undefined) mapped.minPrice = price[0];
    if (price[1] !== undefined) mapped.maxPrice = price[1];
  }
  if (Array.isArray(filterOrder) && filterOrder.length) {
    mapped.filterOrder = filterOrder;
  }

  const query = buildQuery(mapped);
  const url = `${BASE}/catalog/${category}${query ? `?${query}` : ""}`;

  const json = await fetchJson(url, { ttl: CACHE_TTL.list });
  return Array.isArray(json) ? { data: json, totalPages: 1 } : json;
}

/**
 * Get a single product by id.
 */
export async function getProductById(category, id) {
  const url = `${BASE}/catalog/${category}/${id}`;
  const json = await fetchJson(url, { ttl: CACHE_TTL.detail });
  return json.data ?? json;
}

/** Warm the detail cache when the user hovers a product card. */
export function prefetchProduct(category, id) {
  if (!category || !id) return;
  const url = `${BASE}/catalog/${category}/${id}`;
  if (getCached(url)) return;
  fetchJson(url, { ttl: CACHE_TTL.detail }).catch(() => {});
}

/** Resolve catalog id from SKU for order line-item links. */
export async function lookupProductBySku(sku, category = "") {
  if (!sku?.trim()) throw new Error("SKU is required");

  const params = new URLSearchParams({ sku: sku.trim() });
  if (category) params.set("category", category);

  const url = `${BASE}/products/lookup?${params}`;
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error("Product not found");

  const json = await res.json();
  return json.data;
}

/**
 * Search products by name across all categories.
 * q: search query string
 * limit: max preview results (default 5)
 */
export async function searchProducts(q, limit = 12, page = 1, { signal } = {}) {
  if (!q || !q.trim()) return { data: [], total: 0, breakdown: [] };

  const url = `${BASE}/search?q=${encodeURIComponent(q.trim())}&limit=${limit}&page=${page}`;

  if (signal?.aborted) {
    throw new DOMException("The operation was aborted.", "AbortError");
  }

  if (!signal) {
    const cached = getCached(url);
    if (cached) return cached;
  }

  const res = await fetch(url, { signal, credentials: "include" });
  if (!res.ok) throw new Error(`Request failed: ${res.status} ${url}`);

  const json = await res.json();
  if (!signal) setCached(url, json, CACHE_TTL.search);
  return json;
}

// Get dynamic filter options for a category (always fresh — admin catalogue changes often)
export async function getFilters(category, { force = false } = {}) {
  const url = `${BASE}/catalog/${category}/filters`;
  if (force) cache.delete(url);

  const res = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Request failed: ${res.status} ${url}`);

  return res.json();
}
