/**
 * In-memory cache + helpers for catalogue aisle configuration.
 * Single source of truth for nav, routes, filters, and admin product metadata.
 */

import CatalogCategory from '../models/catalogCategory.model.js';
import { DEFAULT_CATALOG_CATEGORIES, RESERVED_CATALOG_SLUGS } from '../config/defaultCatalogCategories.js';
import { invalidateAllCatalogFilterCaches } from '../util/filter.util.js';

const CACHE_TTL_MS = 60_000;

let cache = {
  loadedAt: 0,
  categories: [],
  bySlug: new Map(),
  bySource: new Map(),
};

function rebuildIndexes(categories) {
  const bySlug = new Map();
  const bySource = new Map();
  for (const cat of categories) {
    bySlug.set(cat.apiSlug, cat);
    bySource.set(cat.sourceCollection, cat);
  }
  cache = {
    loadedAt: Date.now(),
    categories,
    bySlug,
    bySource,
  };
}

export function invalidateCatalogCategoryCache() {
  cache = { loadedAt: 0, categories: [], bySlug: new Map(), bySource: new Map() };
  invalidateAllCatalogFilterCaches();
}

export function serializeCategory(doc) {
  const plain = doc?.toObject ? doc.toObject() : { ...doc };
  return {
    id: String(plain._id),
    apiSlug: plain.apiSlug,
    sourceCollection: plain.sourceCollection,
    label: plain.label,
    outcome: plain.outcome || '',
    heroDescription: plain.heroDescription || '',
    route: `/${plain.apiSlug}`,
    navOrder: plain.navOrder ?? 0,
    navVisible: plain.navVisible !== false,
    active: plain.active !== false,
    filterConfig: plain.filterConfig || [],
    filterFieldKeys: plain.filterFieldKeys || [],
    filterAttrKeys: plain.filterAttrKeys || [],
    specFields: plain.specFields || [],
    productTypes: plain.productTypes || [],
    behaviors: {
      hideFinish: Boolean(plain.behaviors?.hideFinish),
      hideCollection: Boolean(plain.behaviors?.hideCollection),
      cardSubtitleField: plain.behaviors?.cardSubtitleField || 'collection',
    },
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

export async function loadCatalogCategories({ force = false } = {}) {
  const fresh = cache.loadedAt && Date.now() - cache.loadedAt < CACHE_TTL_MS;
  if (!force && fresh && cache.categories.length) {
    return cache.categories;
  }

  const docs = await CatalogCategory.find({ active: true })
    .sort({ navOrder: 1, label: 1 })
    .lean();

  const categories = docs.map(serializeCategory);
  rebuildIndexes(categories);
  return categories;
}

export async function loadAllCatalogCategoriesAdmin() {
  const docs = await CatalogCategory.find().sort({ navOrder: 1, label: 1 }).lean();
  return docs.map(serializeCategory);
}

export function getCatalogCategoriesSync() {
  return cache.categories;
}

export function getCategoryBySlugSync(slug) {
  return cache.bySlug.get(String(slug || '').toLowerCase()) || null;
}

export function getCategoryBySourceSync(sourceCollection) {
  return cache.bySource.get(sourceCollection) || null;
}

export function getSourceCollectionsForAdmin() {
  return cache.categories.map((c) => ({
    value: c.sourceCollection,
    label: c.label,
    apiSlug: c.apiSlug,
  }));
}

export function getSpecFieldsMap() {
  const map = {};
  for (const cat of cache.categories) {
    map[cat.sourceCollection] = cat.specFields || [];
  }
  return map;
}

export function getSourceByApiMap() {
  const map = {};
  for (const cat of cache.categories) {
    map[cat.apiSlug] = cat.sourceCollection;
  }
  return map;
}

export function getApiBySourceMap() {
  const map = {};
  for (const cat of cache.categories) {
    map[cat.sourceCollection] = cat.apiSlug;
  }
  return map;
}

export function getSourceLines() {
  return cache.categories.map((c) => c.sourceCollection);
}

export async function ensureCatalogCategoriesSeeded() {
  const count = await CatalogCategory.countDocuments();
  if (count > 0) {
    await loadCatalogCategories({ force: true });
    return { seeded: false, count };
  }

  await CatalogCategory.insertMany(DEFAULT_CATALOG_CATEGORIES);
  await loadCatalogCategories({ force: true });
  console.log(`Catalog: seeded ${DEFAULT_CATALOG_CATEGORIES.length} default categories`);
  return { seeded: true, count: DEFAULT_CATALOG_CATEGORIES.length };
}

export function validateCatalogSlug(slug) {
  const normalized = String(slug || '').trim().toLowerCase();
  if (!normalized) return 'URL slug is required.';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
    return 'URL slug must use lowercase letters, numbers, and hyphens only.';
  }
  if (RESERVED_CATALOG_SLUGS.has(normalized)) {
    return `"${normalized}" is reserved and cannot be used as a catalogue slug.`;
  }
  return null;
}

export async function assertUniqueCategoryFields(payload, { excludeId = null } = {}) {
  const slug = String(payload.apiSlug || '').trim().toLowerCase();
  const source = String(payload.sourceCollection || '').trim();

  const slugQuery = { apiSlug: slug };
  const sourceQuery = { sourceCollection: source };
  if (excludeId) {
    slugQuery._id = { $ne: excludeId };
    sourceQuery._id = { $ne: excludeId };
  }

  if (await CatalogCategory.exists(slugQuery)) {
    throw new Error(`A category with URL slug "${slug}" already exists.`);
  }
  if (await CatalogCategory.exists(sourceQuery)) {
    throw new Error(`A category with source collection "${source}" already exists.`);
  }
}

export function deriveFilterKeysFromConfig(filterConfig = []) {
  const TOP_LEVEL = new Set(['brand', 'finish', 'collection']);
  const fieldKeys = [];
  const attrKeys = [];

  for (const item of filterConfig) {
    if (!item?.field || item.type === 'range') continue;
    if (TOP_LEVEL.has(item.field)) fieldKeys.push(item.field);
    else attrKeys.push(item.field);
  }

  return {
    filterFieldKeys: [...new Set(fieldKeys)],
    filterAttrKeys: [...new Set(attrKeys)],
  };
}
