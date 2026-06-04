const BASE = "http://localhost:3000/api";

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

/**
 * Get products for a category with optional filters.
 * category: "faucets" | "basins" | "showers"
 */
export async function getProducts(category, filters = {}) {
  // Extract price range from filters and map to minPrice/maxPrice
  const { price, ...rest } = filters;
  const mapped = { ...rest };
  if (Array.isArray(price)) {
    if (price[0] !== undefined) mapped.minPrice = price[0];
    if (price[1] !== undefined) mapped.maxPrice = price[1];
  }

  const query = buildQuery(mapped);
  const url = `${BASE}/${category}${query ? `?${query}` : ""}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${category}: ${res.status}`);
  const json = await res.json();
  // backend returns { data: [...] }
  return Array.isArray(json) ? json : (json.data ?? json);
}

/**
 * Get a single product by id.
 */
export async function getProductById(category, id) {
  const url = `${BASE}/${category}/${id}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Product not found: ${res.status}`);
  const json = await res.json();
  return json.data ?? json;
}

/**
 * Get dynamic filter options for a category from the backend.
 * Returns e.g. { mountingType: [...], finish: [...], price: { min, max } }
 */
export async function getFilters(category) {
  const url = `${BASE}/${category}/filters`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch filters for ${category}: ${res.status}`);
  return res.json();
}