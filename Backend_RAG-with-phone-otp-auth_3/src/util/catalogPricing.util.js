import { enrichProductsWithPricing } from './pricing.util.js';
import { toCatalogList, toCatalogProduct } from './catalog.util.js';

/** Enrich raw product docs with dynamic pricing, then normalize for API. */
export async function catalogListResponse(docs) {
  const priced = await enrichProductsWithPricing(docs);
  return toCatalogList(priced);
}

export async function catalogDetailResponse(doc) {
  const [priced] = await enrichProductsWithPricing([doc]);
  return toCatalogProduct(priced);
}
