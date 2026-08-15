import Product from '../models/product.model.js';
import { getSourceByApi } from '../util/catalog.util.js';

/** Search + breakdown: map source_collection to API category slug. */
export function buildCatalogRegistry() {
  const sourceByApi = getSourceByApi();
  return Object.entries(sourceByApi).map(([apiCategory, sourceCollection]) => ({
    apiCategory,
    sourceCollection,
    category: apiCategory,
  }));
}

export function buildModelRegistry() {
  return buildCatalogRegistry().map(({ apiCategory, sourceCollection }) => ({
    category: apiCategory,
    sourceCollection,
    model: Product,
    scope: {
      source_collection: sourceCollection,
      is_concealed_part: { $ne: true },
      is_visible: { $ne: false },
    },
  }));
}

export const CATALOG_REGISTRY = buildCatalogRegistry();
export const MODEL_REGISTRY = buildModelRegistry();

export { Product };
export { getSourceByApi as SOURCE_BY_API_FN, getApiBySource as API_BY_SOURCE_FN } from '../util/catalog.util.js';
