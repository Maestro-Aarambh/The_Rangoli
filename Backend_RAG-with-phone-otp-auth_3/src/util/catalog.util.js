import {
  getApiBySourceMap,
  getCatalogCategoriesSync,
  getSourceByApiMap,
} from '../services/catalogCategory.service.js';

/** Static fallback when DB cache is not warmed yet. */
const STATIC_SOURCE_BY_API = {
  faucets: 'faucets',
  basins: 'basins',
  showers: 'showers',
  sanitaryware: 'sanitarywares',
  accessories: 'accessories',
  pipes: 'pipes',
};

const STATIC_API_BY_SOURCE = {
  faucets: 'faucets',
  basins: 'basins',
  showers: 'showers',
  sanitarywares: 'sanitaryware',
  accessories: 'accessories',
  pipes: 'pipes',
};

function resolveSourceByApi() {
  const cached = getSourceByApiMap();
  if (Object.keys(cached).length) return cached;
  const cats = getCatalogCategoriesSync();
  if (cats.length) {
    return Object.fromEntries(cats.map((c) => [c.apiSlug, c.sourceCollection]));
  }
  return STATIC_SOURCE_BY_API;
}

function resolveApiBySource() {
  const cached = getApiBySourceMap();
  if (Object.keys(cached).length) return cached;
  const cats = getCatalogCategoriesSync();
  if (cats.length) {
    return Object.fromEntries(cats.map((c) => [c.sourceCollection, c.apiSlug]));
  }
  return STATIC_API_BY_SOURCE;
}

export function getSourceByApi() {
  return resolveSourceByApi();
}

export function getApiBySource() {
  return resolveApiBySource();
}

/** @deprecated Use getSourceByApi() — kept for existing imports. */
export const SOURCE_BY_API = new Proxy(STATIC_SOURCE_BY_API, {
  get(_target, prop) {
    const map = resolveSourceByApi();
    return map[prop] ?? STATIC_SOURCE_BY_API[prop];
  },
});

/** @deprecated Use getApiBySource() — kept for existing imports. */
export const API_BY_SOURCE = new Proxy(STATIC_API_BY_SOURCE, {
  get(_target, prop) {
    const map = resolveApiBySource();
    return map[prop] ?? STATIC_API_BY_SOURCE[prop];
  },
});

export function baseScope(sourceCollection) {
  return {
    source_collection: sourceCollection,
    is_concealed_part: { $ne: true },
    is_visible: { $ne: false },
  };
}

/** Normalize RAG product fields for ecommerce frontend contract. */
export function toCatalogProduct(doc) {
  if (!doc) return doc;

  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const apiBySource = resolveApiBySource();
  const apiCategory =
    apiBySource[plain.source_collection] || plain.category || plain.source_collection;

  const listPrice = plain.listPrice ?? plain.price;
  const effectivePrice = plain.effectivePrice ?? plain.price;

  return {
    ...plain,
    category: apiCategory,
    finish: plain.finish ?? plain.finish_display ?? plain.finish_canonical ?? plain.finish,
    listPrice,
    effectivePrice,
    price: effectivePrice,
    hasDiscount: Boolean(plain.hasDiscount ?? (effectivePrice < listPrice)),
  };
}

export function toCatalogList(docs) {
  return (docs || []).map(toCatalogProduct);
}

export const DETAIL_EXCLUDE = {
  embedding: 0,
  embedding_text: 0,
  advisor_context: 0,
  embedding_model: 0,
};
