import { API_BASE } from "@/config/api";
import { FALLBACK_CATALOG_CATEGORIES } from "@/lib/catalogDefaults";

async function parseResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

/**
 * Public catalogue aisles for nav + listing pages.
 */
export async function fetchCatalogCategories() {
  try {
    const res = await fetch(`${API_BASE}/catalog/categories`, {
      credentials: "include",
      cache: "no-store",
    });
    const json = await parseResponse(res);
    const items = json.data || [];
    return items.length ? items : FALLBACK_CATALOG_CATEGORIES;
  } catch (err) {
    console.warn("[catalog] using fallback categories:", err.message);
    return FALLBACK_CATALOG_CATEGORIES;
  }
}
