const BASE = "http://localhost:5000/api";

/**
 * Build a clean query string from a filters object.
 * Skips empty arrays, null, undefined, empty strings.
 */
function buildQuery(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) {
      if (value.length === 0) return;
      // send arrays as repeated params: ?finish=Chrome&finish=Black
      value.forEach(v => params.append(key, v));
    } else {
      params.set(key, value);
    }
  });

  return params.toString();
}

/**
 * Get products for a category with optional filters.
 *
 * Usage:
 *   getProducts("faucets", { finish: ["Chrome"], sort: "price_asc" })
 *   → GET /api/products/faucets?finish=Chrome&sort=price_asc
 *
 * Returns: { products: [], total: N }  or  []  depending on your backend
 */
export async function getProducts(category, filters = {}) {
  const query = buildQuery(filters);
  const url = `${BASE}/products/${category}${query ? `?${query}` : ""}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${category}: ${res.status}`);
  return res.json();
}

/**
 * Get a single product by id within a category.
 *
 * Usage:
 *   getProductById("faucets", "64abc123")
 *   → GET /api/products/faucets/64abc123
 *
 * Returns: full product document
 */
export async function getProductById(category, id) {
  const url = `${BASE}/products/${category}/${id}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Product not found: ${res.status}`);
  return res.json();
}
