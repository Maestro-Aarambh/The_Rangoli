/**
 * When a chat product is selected, prefix the user message so Aqua
 * resolves the SKU reliably (ordinal / reference follow-ups can miss).
 */
export function prefixMessageWithSelectedProduct(text, product) {
  const raw = (text || "").trim();
  if (!raw || !product?.sku) return raw;

  const sku = String(product.sku).trim().toUpperCase();
  if (!sku) return raw;

  // Already grounded on this SKU — don't double-prefix
  const skuEsc = sku.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`\\bSKU\\s*${skuEsc}\\b`, "i").test(raw)) {
    return raw;
  }

  const name = (product.name || "").trim();
  const label = name ? `SKU ${sku} (${name})` : `SKU ${sku}`;
  return `About ${label}: ${raw}`;
}
