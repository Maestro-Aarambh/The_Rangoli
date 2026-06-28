import Product from '../models/product.model.js';
import { SOURCE_BY_API, API_BY_SOURCE } from '../util/catalog.util.js';

/** Search + breakdown: map source_collection to API category slug. */
export const CATALOG_REGISTRY = Object.entries(SOURCE_BY_API).map(([apiCategory, sourceCollection]) => ({
  apiCategory,
  sourceCollection,
  category: apiCategory,
}));

export const MODEL_REGISTRY = CATALOG_REGISTRY.map(({ apiCategory, sourceCollection }) => ({
  category: apiCategory,
  sourceCollection,
  model: Product,
  scope: { source_collection: sourceCollection, is_concealed_part: { $ne: true }, is_visible: { $ne: false } },
}));

export { Product, API_BY_SOURCE, SOURCE_BY_API };