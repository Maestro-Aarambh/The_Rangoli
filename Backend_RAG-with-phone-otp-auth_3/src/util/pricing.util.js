/**
 * Dynamic pricing + visibility — resolved at read time from rules and overrides.
 */

import Product from '../models/product.model.js';
import PricingRule from '../models/pricingRule.model.js';
import ProductOverride from '../models/productOverride.model.js';
import { getSourceLines } from '../services/catalogCategory.service.js';

const CACHE_TTL_MS = 30_000;

const STATIC_SOURCE_LINES = ['faucets', 'basins', 'showers', 'sanitarywares', 'accessories', 'pipes'];

function resolveSourceLines() {
  const lines = getSourceLines();
  return lines.length ? lines : STATIC_SOURCE_LINES;
}

export const SOURCE_LINES = new Proxy(STATIC_SOURCE_LINES, {
  get(target, prop) {
    const lines = resolveSourceLines();
    if (prop === 'length') return lines.length;
    if (prop === Symbol.iterator) return lines[Symbol.iterator].bind(lines);
    if (typeof prop === 'string' && /^\d+$/.test(prop)) return lines[Number(prop)];
    if (prop === 'includes') return lines.includes.bind(lines);
    if (prop === 'map') return lines.map.bind(lines);
    if (prop === 'filter') return lines.filter.bind(lines);
    if (prop === 'forEach') return lines.forEach.bind(lines);
    if (prop === 'some') return lines.some.bind(lines);
    return target[prop];
  },
});

let cache = null;
let cacheAt = 0;

function normalizeSku(sku) {
  return sku ? String(sku).trim().toUpperCase() : '';
}

function normalizeBrand(brand) {
  return brand ? String(brand).trim() : '';
}

function ruleIsActive(rule, now = new Date()) {
  if (!rule.active) return false;
  if (rule.startsAt && now < new Date(rule.startsAt)) return false;
  if (rule.endsAt && now > new Date(rule.endsAt)) return false;
  return true;
}

function roundInr(n) {
  return Math.max(0, Math.round(Number(n) || 0));
}

function applyPercent(listPrice, percent) {
  const p = Math.min(100, Math.max(0, Number(percent) || 0));
  return roundInr(listPrice * (1 - p / 100));
}

export function invalidatePricingCache() {
  cache = null;
  cacheAt = 0;
}

export async function getPricingContext() {
  if (cache && Date.now() - cacheAt < CACHE_TTL_MS) {
    return cache;
  }

  const now = new Date();
  const [rules, overrides] = await Promise.all([
    PricingRule.find({ active: true }).lean(),
    ProductOverride.find({}).lean(),
  ]);

  const activeRules = rules.filter((r) => ruleIsActive(r, now));
  const overrideBySku = new Map();
  for (const o of overrides) {
    overrideBySku.set(normalizeSku(o.sku), o);
  }

  cache = { activeRules, overrideBySku, loadedAt: now };
  cacheAt = Date.now();
  return cache;
}

function productBrand(product) {
  return normalizeBrand(product.brand);
}

function pickBrandRule(product, ctx) {
  const brand = productBrand(product);
  if (!brand) return null;

  const coll = product.source_collection || product.category || '';
  const productType = (product.type || '').trim();

  const lineRules = ctx.activeRules.filter(
    (r) => r.scope === 'brand_line'
      && normalizeBrand(r.brand).toLowerCase() === brand.toLowerCase()
      && r.source_collection === coll,
  );

  // Compare product types ignoring letter case: "CPVC Fittings" == "CPVC FITTINGS"
  const typeKey = productType.toLowerCase();
  const typeSpecific = lineRules.filter(
    (r) => r.product_type && String(r.product_type).trim().toLowerCase() === typeKey,
  );
  if (typeSpecific.length) return typeSpecific[0];

  const lineWide = lineRules.filter((r) => !r.product_type);
  if (lineWide.length) return lineWide[0];

  const brandRules = ctx.activeRules.filter(
    (r) => r.scope === 'brand'
      && normalizeBrand(r.brand).toLowerCase() === brand.toLowerCase(),
  );
  return brandRules[0] || null;
}

/**
 * Resolve pricing fields for one catalogue product document.
 */
export function resolveProductPricing(product, ctx) {
  const sku = normalizeSku(product.sku);
  const override = ctx.overrideBySku.get(sku);
  const listPrice = roundInr(product.listPrice != null ? product.listPrice : product.price);
  const isVisible = override?.isVisible !== false;

  let effectivePrice = listPrice;
  let discountPercent = 0;
  let pricingSource = 'list';

  if (override?.salePrice != null && override.salePrice >= 0) {
    effectivePrice = roundInr(override.salePrice);
    discountPercent = listPrice > 0
      ? Math.round((1 - effectivePrice / listPrice) * 100)
      : 0;
    pricingSource = 'sku_fixed';
  } else if (override?.discountPercent != null && override.discountPercent > 0) {
    discountPercent = override.discountPercent;
    effectivePrice = applyPercent(listPrice, discountPercent);
    pricingSource = 'sku_percent';
  } else {
    const rule = pickBrandRule(product, ctx);
    if (rule?.discountPercent > 0) {
      discountPercent = rule.discountPercent;
      effectivePrice = applyPercent(listPrice, discountPercent);
      pricingSource = rule.scope === 'brand_line' ? 'brand_line' : 'brand';
    }
  }

  if (effectivePrice > listPrice) {
    effectivePrice = listPrice;
    discountPercent = 0;
  }

  return {
    listPrice,
    effectivePrice,
    discountPercent: discountPercent > 0 ? discountPercent : 0,
    isVisible,
    pricingSource,
    hasDiscount: effectivePrice < listPrice,
  };
}

/** Attach pricing to product; `price` becomes effective (sale) price. */
export function enrichProductWithPricing(product, ctx) {
  if (!product) return product;
  const plain = typeof product.toObject === 'function' ? product.toObject() : { ...product };
  const pricing = resolveProductPricing(plain, ctx);

  return {
    ...plain,
    listPrice: pricing.listPrice,
    effectivePrice: pricing.effectivePrice,
    discountPercent: pricing.discountPercent,
    hasDiscount: pricing.hasDiscount,
    isVisible: pricing.isVisible,
    price: pricing.effectivePrice,
  };
}

export async function enrichProductsWithPricing(docs) {
  if (!docs?.length) return [];
  const ctx = await getPricingContext();
  return docs.map((d) => enrichProductWithPricing(d, ctx));
}

/** Mongo scope: visible catalogue products (excludes admin-hidden). */
export function visibleCatalogFilter(extra = {}) {
  return {
    ...extra,
    is_concealed_part: { $ne: true },
    is_visible: { $ne: false },
  };
}

export async function syncProductVisibilityFlag(sku, isVisible) {
  const normalized = normalizeSku(sku);
  if (!normalized) return;
  await Product.updateMany(
    { sku: { $regex: new RegExp(`^${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } },
    { $set: { is_visible: Boolean(isVisible) } },
  );
}

export { normalizeSku };