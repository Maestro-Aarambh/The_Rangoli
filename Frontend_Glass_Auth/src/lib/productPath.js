/** Normalize stored category values to frontend route segments. */
export function normalizeCategory(category) {
  if (!category) return "";
  const value = String(category).toLowerCase();
  if (value === "sanitarywares") return "sanitaryware";
  return value;
}

export function productDetailPath(category, productId) {
  const cat = normalizeCategory(category);
  if (!cat || !productId) return null;
  return `/${cat}/${productId}`;
}
